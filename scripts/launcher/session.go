package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

// Opening the gift is split in two processes. The app the recipient double-clicks only
// finds the gift, starts or reuses a background server, opens the browser and exits at once.
// macOS therefore never keeps a stale app instance around (the cause of "The application
// Everlight is not open anymore" on a second launch), and the server stays alive for as long
// as the gift page sends heartbeats, independent of any browser process.
const (
	firstBeatGrace = 2 * time.Minute  // browser start, first load and the camera prompt
	visibleTimeout = 30 * time.Second // page open and visible: it beats every 5 s
	hiddenTimeout  = 20 * time.Minute // background tabs throttle their timers
	closingTimeout = 8 * time.Second  // page said goodbye; a reload beats again in time
)

// ---- debug log -------------------------------------------------------------

var (
	logMu   sync.Mutex
	logFile *os.File
	pending []string
)

// openLog writes launcher.log next to the gift (the extracted Everlight folder), or in the
// user cache folder when that folder is read-only.
func openLog(directory string) {
	logMu.Lock()
	defer logMu.Unlock()
	if logFile != nil {
		return
	}
	candidates := []string{filepath.Join(directory, "launcher.log")}
	if cache, err := os.UserCacheDir(); err == nil {
		candidates = append(candidates, filepath.Join(cache, "Everlight", "launcher.log"))
	}
	for _, name := range candidates {
		if info, err := os.Stat(name); err == nil && info.Size() > 1<<20 {
			_ = os.Rename(name, name+".old")
		}
		_ = os.MkdirAll(filepath.Dir(name), 0o755)
		file, err := os.OpenFile(name, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
		if err == nil {
			logFile = file
			break
		}
	}
	for _, line := range pending {
		writeLine(line)
	}
	pending = nil
}

func writeLine(line string) {
	if logFile != nil {
		_, _ = logFile.WriteString(line)
	}
}

func logf(format string, args ...any) {
	line := fmt.Sprintf("%s [%d] %s\n", time.Now().Format("2006-01-02 15:04:05.000"), os.Getpid(), fmt.Sprintf(format, args...))
	logMu.Lock()
	defer logMu.Unlock()
	if logFile == nil {
		pending = append(pending, line)
		return
	}
	writeLine(line)
}

// ---- single instance -------------------------------------------------------

type lockInfo struct {
	PID   int    `json:"pid"`
	Port  int    `json:"port"`
	Token string `json:"token"`
	Dir   string `json:"dir"`
}

func (l lockInfo) base() string { return fmt.Sprintf("http://127.0.0.1:%d/%s/", l.Port, l.Token) }

func lockPath() (string, error) {
	cache, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(cache, "Everlight", "server.lock"), nil
}

func readLock() (lockInfo, bool) {
	var info lockInfo
	name, err := lockPath()
	if err != nil {
		return info, false
	}
	data, err := os.ReadFile(name)
	if err != nil || json.Unmarshal(data, &info) != nil || info.Port == 0 || info.Token == "" {
		return info, false
	}
	return info, true
}

func writeLock(info lockInfo) error {
	name, err := lockPath()
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		return err
	}
	data, _ := json.Marshal(info)
	temp := fmt.Sprintf("%s.%d.tmp", name, os.Getpid())
	if err := os.WriteFile(temp, data, 0o600); err != nil {
		return err
	}
	return os.Rename(temp, name)
}

func removeLock(pid int) {
	if info, ok := readLock(); ok && info.PID == pid {
		if name, err := lockPath(); err == nil {
			_ = os.Remove(name)
		}
	}
}

var probe = &http.Client{Timeout: 1500 * time.Millisecond}

func answers(info lockInfo) bool {
	response, err := probe.Get(info.base() + "_alive")
	if err != nil {
		return false
	}
	response.Body.Close()
	return response.StatusCode == http.StatusNoContent
}

func sameDir(a, b string) bool {
	a, b = filepath.Clean(a), filepath.Clean(b)
	if runtime.GOOS == "windows" || runtime.GOOS == "darwin" {
		return strings.EqualFold(a, b)
	}
	return a == b
}

// ---- launcher (the double-clicked app) -------------------------------------

func launch() error {
	executable, err := os.Executable()
	if err != nil {
		return err
	}
	// A gift that is already open is reused before anything else, so a relaunch of a
	// translocated Mac app does not ask for the folder again.
	if info, ok := readLock(); ok && answers(info) {
		beside := besideApp(executable)
		if root, err := openGift(beside); err != nil || sameDir(info.Dir, beside) {
			if err == nil {
				root.Close()
			}
			openLog(info.Dir)
			logf("relaunch: reusing running server pid %d on port %d", info.PID, info.Port)
			return openBrowser(info.base())
		} else {
			root.Close()
		}
	}
	directory, err := locateGift(executable)
	if err != nil {
		if !errors.Is(err, errCancelled) {
			logf("gift folder not found")
			showMessage(extractFirst)
		}
		return nil
	}
	openLog(directory)
	logf("launch %s/%s", runtime.GOOS, runtime.GOARCH)

	if info, ok := readLock(); ok {
		switch {
		case answers(info) && sameDir(info.Dir, directory):
			logf("reusing running server pid %d on port %d", info.PID, info.Port)
			return openBrowser(info.base())
		case answers(info):
			// Another gift is open: hand the browser over to this one.
			logf("asking server pid %d to stop", info.PID)
			if response, err := probe.Post(info.base()+"_quit", "text/plain", strings.NewReader("bye")); err == nil {
				response.Body.Close()
			}
		default:
			logf("removing stale lock for pid %d", info.PID)
		}
		if name, err := lockPath(); err == nil {
			_ = os.Remove(name)
		}
	}

	server := exec.Command(executable, "--serve", directory)
	server.Dir = directory
	detach(server)
	if err := server.Start(); err != nil {
		return fmt.Errorf("start server: %w", err)
	}
	pid := server.Process.Pid
	_ = server.Process.Release()
	logf("started server pid %d", pid)

	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		if info, ok := readLock(); ok && info.PID == pid && answers(info) {
			return openBrowser(info.base())
		}
		time.Sleep(100 * time.Millisecond)
	}
	return errors.New("the gift server did not start")
}

// ---- server (detached process) ---------------------------------------------

type lifetime struct {
	mu      sync.Mutex
	started time.Time
	last    time.Time
	beaten  bool
	state   string
}

func (l *lifetime) beat(state string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if state != "hidden" && state != "bye" {
		state = "visible"
	}
	// Closing a tab reports "bye" and then "hidden"; only a visible page (a reload) revives it.
	if l.state == "bye" && state == "hidden" {
		return
	}
	if state != l.state {
		logf("page is %s", state)
	}
	l.last, l.beaten, l.state = time.Now(), true, state
}

// touch records a file request: it keeps the server up while a page is loading.
func (l *lifetime) touch() {
	l.mu.Lock()
	defer l.mu.Unlock()
	if !l.beaten || l.state != "bye" {
		l.last = time.Now()
	}
}

func (l *lifetime) expired() (bool, string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	idle := time.Since(l.last)
	switch {
	case !l.beaten:
		return idle > firstBeatGrace, "no page heartbeat arrived"
	case l.state == "bye":
		return idle > closingTimeout, "the page was closed"
	case l.state == "hidden":
		return idle > hiddenTimeout, "the page stayed in the background"
	default:
		return idle > visibleTimeout, "heartbeats stopped"
	}
}

func serve(directory string) error {
	root, err := openGift(directory)
	if err != nil {
		return err
	}
	defer root.Close()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer listener.Close()
	var token [24]byte
	if _, err := rand.Read(token[:]); err != nil {
		return err
	}
	info := lockInfo{PID: os.Getpid(), Port: listener.Addr().(*net.TCPAddr).Port, Token: hex.EncodeToString(token[:]), Dir: directory}
	host := listener.Addr().String()
	life := &lifetime{started: time.Now(), last: time.Now()}
	server := &http.Server{
		Handler:           giftHandler(root, host, "/"+info.Token+"/", life),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       30 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}
	defer server.Close()
	done := make(chan error, 1)
	go func() { done <- server.Serve(listener) }()
	if err := writeLock(info); err != nil {
		return err
	}
	defer removeLock(info.PID)
	logf("serving on 127.0.0.1:%d", info.Port)

	check := time.NewTicker(time.Second)
	defer check.Stop()
	for {
		select {
		case err := <-done:
			return err
		case <-check.C:
			if over, reason := life.expired(); over {
				logf("stopping: %s", reason)
				return nil
			}
		}
	}
}

var errCancelled = errors.New("folder selection cancelled")

// openBrowser prefers Chrome or Edge in a dedicated profile so that the gift's
// music may start without a click, then falls back to the default browser.
func openBrowser(address string) error {
	if os.Getenv("EVERLIGHT_NO_BROWSER") != "" {
		// Automated checks open the address themselves.
		logf("browser skipped for testing")
		return nil
	}
	if os.Getenv("EVERLIGHT_DEFAULT_BROWSER") == "" {
		if cache, err := os.UserCacheDir(); err == nil {
			profile := filepath.Join(cache, "Everlight", "browser")
			for _, browser := range chromiumBrowsers() {
				if info, err := os.Stat(browser); err != nil || info.IsDir() {
					continue
				}
				if err := startChromium(browser, profile, address); err == nil {
					logf("opened %s", filepath.Base(browser))
					return nil
				} else {
					logf("could not start %s", filepath.Base(browser))
				}
			}
		}
	}
	logf("opening the default browser")
	return openDefault(address)
}
