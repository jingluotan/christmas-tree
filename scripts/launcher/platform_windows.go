package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

func besideApp(executable string) string { return filepath.Dir(executable) }

func locateGift(executable string) (string, error) {
	directory := filepath.Dir(executable)
	root, err := openGift(directory)
	if err != nil {
		return "", err
	}
	root.Close()
	return directory, nil
}

// detach starts the gift server without a console and outside the launcher's process group.
func detach(command *exec.Cmd) {
	const detachedProcess, newProcessGroup = 0x00000008, 0x00000200
	command.SysProcAttr = &syscall.SysProcAttr{CreationFlags: detachedProcess | newProcessGroup, HideWindow: true}
}

func chromiumBrowsers() []string {
	var paths []string
	for _, base := range []string{os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)"), os.Getenv("LocalAppData")} {
		if base != "" {
			paths = append(paths, filepath.Join(base, "Google", "Chrome", "Application", "chrome.exe"),
				filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe"))
		}
	}
	return paths
}

func startChromium(browser, profile, address string) error {
	command := exec.Command(browser, "--user-data-dir="+profile, "--no-first-run",
		"--no-default-browser-check", "--autoplay-policy=no-user-gesture-required", "--new-window", address)
	if err := command.Start(); err != nil {
		return err
	}
	go command.Wait()
	return nil
}

func openDefault(address string) error {
	open, _ := syscall.UTF16PtrFromString("open")
	url, _ := syscall.UTF16PtrFromString(address)
	shell := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW")
	code, _, _ := shell.Call(0, uintptr(unsafe.Pointer(open)), uintptr(unsafe.Pointer(url)), 0, 0, 1)
	if code <= 32 {
		return errors.New("the default browser did not open")
	}
	return nil
}

func showMessage(message string) {
	title, _ := syscall.UTF16PtrFromString("Everlight")
	body, _ := syscall.UTF16PtrFromString(message)
	box := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
	box.Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(title)), 0x40)
}
