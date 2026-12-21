package main

import (
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"regexp"
	"strings"
)

const extractFirst = "Extract the entire ZIP first. Keep the Everlight files together, then open the tree launcher again.\n\n请先完整解压 ZIP 压缩包，将 Everlight 文件放在一起，再打开圣诞树启动器。"
const startFailed = "Everlight could not open your browser. Open index.html in the extracted folder for mouse controls.\n\nEverlight 无法打开浏览器。可打开解压文件夹中的 index.html 使用鼠标控制。"

var required = []string{
	"index.html", "assets/gift.css", "assets/card-data.js", "assets/stroke-data.js", "assets/runtime.js",
	"vision/offline-worker.js", "vision/vision_wasm_nosimd_internal.js",
	"vision/vision_wasm_nosimd_internal.wasm", "vision/hand_landmarker.task",
}

var fixedFiles = map[string]bool{
	"art/favicon.svg": true, "art/night.webp": true, "art/snow.webp": true, "art/cabin.webp": true,
	"art/everlight-front.png": true,
	"audio/jingle-bells.mp3":  true, "audio/silent-night.mp3": true, "audio/o-christmas-tree.mp3": true, "audio/away-in-a-manger.mp3": true,
	"media/custom-background.webp": true,
	// SIMD MediaPipe build, used when the browser supports WebAssembly SIMD (nosimd stays the fallback).
	"vision/vision_wasm_internal.js": true, "vision/vision_wasm_internal.wasm": true,
}

var photoPath = regexp.MustCompile(`^photos/photo-[1-9][0-9]*\.webp$`)
var musicPath = regexp.MustCompile(`^media/custom-music\.(mp3|wav|ogg|m4a|aac|flac|webm)$`)

var mimeTypes = map[string]string{
	".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8", ".wasm": "application/wasm",
	".task": "application/octet-stream", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png",
	".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".m4a": "audio/mp4",
	".aac": "audio/aac", ".flac": "audio/flac", ".webm": "audio/webm",
}

func giftFile(root *os.Root, name string) (*os.File, fs.FileInfo, error) {
	// Reject linked entries as well as enforcing os.Root containment on every open.
	for entry := name; entry != "."; entry = path.Dir(entry) {
		info, err := root.Lstat(entry)
		if err != nil {
			return nil, nil, err
		}
		if info.Mode()&os.ModeSymlink != 0 || (entry == name && !info.Mode().IsRegular()) {
			return nil, nil, fs.ErrNotExist
		}
	}
	file, err := root.Open(name)
	if err != nil {
		return nil, nil, err
	}
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() || info.Size() == 0 {
		file.Close()
		return nil, nil, fs.ErrNotExist
	}
	return file, info, nil
}

func openGift(directory string) (*os.Root, error) {
	root, err := os.OpenRoot(directory)
	if err != nil {
		return nil, err
	}
	for _, name := range required {
		file, _, err := giftFile(root, name)
		if err != nil {
			root.Close()
			return nil, err
		}
		file.Close()
	}
	return root, nil
}

func giftHandler(root *os.Root, host, prefix string, life *lifetime) http.Handler {
	allowed := make(map[string]bool, len(required)+len(fixedFiles))
	for _, name := range required {
		allowed[name] = true
	}
	for name := range fixedFiles {
		allowed[name] = true
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("X-Frame-Options", "DENY")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
		site := r.Header.Get("Sec-Fetch-Site")
		name, hasToken := strings.CutPrefix(r.URL.EscapedPath(), prefix)
		if r.Host != host || !hasToken || (site != "" && site != "none" && site != "same-origin") {
			http.NotFound(w, r)
			return
		}
		switch {
		case name == "_alive" && r.Method == http.MethodGet:
			// A second launch asks whether this server still answers; it is not a heartbeat.
			w.WriteHeader(http.StatusNoContent)
			return
		case name == "_alive" && r.Method == http.MethodPost:
			body, _ := io.ReadAll(io.LimitReader(r.Body, 64))
			life.beat(strings.TrimSpace(string(body)))
			w.WriteHeader(http.StatusNoContent)
			return
		case name == "_keepalive" && r.Method == http.MethodHead:
			life.beat("visible")
			w.WriteHeader(http.StatusNoContent)
			return
		case name == "_log" && r.Method == http.MethodPost:
			body, _ := io.ReadAll(io.LimitReader(r.Body, 4096))
			logf("page: %s", strings.ReplaceAll(strings.TrimSpace(string(body)), "\n", " | "))
			w.WriteHeader(http.StatusNoContent)
			return
		case name == "_quit" && r.Method == http.MethodPost:
			life.beat("bye")
			w.WriteHeader(http.StatusNoContent)
			return
		case r.Method != http.MethodGet && r.Method != http.MethodHead:
			http.NotFound(w, r)
			return
		}
		if name == "" {
			name = "index.html"
		}
		if !allowed[name] && !photoPath.MatchString(name) && !musicPath.MatchString(name) {
			logf("refused unknown file")
			http.NotFound(w, r)
			return
		}
		file, info, err := giftFile(root, name)
		if err != nil {
			logf("missing %s", name)
			http.NotFound(w, r)
			return
		}
		defer file.Close()
		life.touch()
		logf("serve %s %s (%d bytes)", r.Method, name, info.Size())
		h.Set("Content-Type", mimeTypes[path.Ext(name)])
		http.ServeContent(w, r, name, info.ModTime(), file)
	})
}

func main() {
	if len(os.Args) == 3 && os.Args[1] == "--serve" {
		// The detached server process: it outlives the short-lived app launch.
		openLog(os.Args[2])
		if err := serve(os.Args[2]); err != nil {
			logf("server stopped with error %T", err)
		}
		return
	}
	if err := launch(); err != nil {
		logf("launch failed %T", err)
		showMessage(startFailed)
	}
}
