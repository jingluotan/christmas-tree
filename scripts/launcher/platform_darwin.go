package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

// besideApp is the folder that holds Everlight.app (Contents/MacOS/Everlight -> ../../..).
func besideApp(executable string) string {
	return filepath.Clean(filepath.Join(filepath.Dir(executable), "..", "..", ".."))
}

func locateGift(executable string) (string, error) {
	directory := besideApp(executable)
	if root, err := openGift(directory); err == nil {
		root.Close()
		return filepath.Clean(directory), nil
	}
	// Gatekeeper can run the bundle from a temporary directory (App Translocation). Let the
	// recipient select the original folder without changing its quarantine status.
	logf("gift files not beside the app, asking for the folder")
	const picker = `activate
try
	set giftFolder to choose folder with prompt "Extract the entire ZIP first. Choose the extracted Everlight folder. / 请先完整解压 ZIP，并选择解压后的 Everlight 文件夹。"
	return POSIX path of giftFolder
on error number -128
	return ""
end try`
	output, err := exec.Command("/usr/bin/osascript", "-e", picker).Output()
	if err != nil {
		return "", err
	}
	directory = strings.TrimSuffix(strings.TrimSpace(string(output)), "/")
	if directory == "" {
		return "", errCancelled
	}
	root, err := openGift(directory)
	if err != nil {
		return "", err
	}
	root.Close()
	return directory, nil
}

// detach runs the gift server in its own session, so it survives the app process exiting
// right after launch and macOS never sees a lingering, unresponsive app instance.
func detach(command *exec.Cmd) {
	command.SysProcAttr = &syscall.SysProcAttr{Setsid: true}
	command.Stdin, command.Stdout, command.Stderr = nil, nil, nil
}

func chromiumBrowsers() []string {
	home, _ := os.UserHomeDir()
	var paths []string
	for _, base := range []string{"/Applications", filepath.Join(home, "Applications")} {
		paths = append(paths, filepath.Join(base, "Google Chrome.app", "Contents", "MacOS", "Google Chrome"),
			filepath.Join(base, "Microsoft Edge.app", "Contents", "MacOS", "Microsoft Edge"))
	}
	return paths
}

// startChromium launches the browser through LaunchServices rather than executing its binary.
// Started as a child of this unsigned launcher, macOS privacy control would treat the launcher as
// responsible for the camera request; the launcher has no camera usage description, so macOS
// terminates the browser when the camera is enabled. Opened with `open`, the browser is its own
// responsible process and asks for the camera under its own name.
func startChromium(browser, profile, address string) error {
	bundle := filepath.Dir(filepath.Dir(filepath.Dir(browser)))
	return exec.Command("/usr/bin/open", "-na", bundle, "--args", "--user-data-dir="+profile, "--no-first-run",
		"--no-default-browser-check", "--autoplay-policy=no-user-gesture-required", "--app="+address).Run()
}

func openDefault(address string) error {
	return exec.Command("/usr/bin/open", address).Run()
}

func showMessage(message string) {
	const alert = `on run argv
	activate
	display dialog (item 1 of argv) buttons {"OK"} default button "OK" with title "Everlight"
end run`
	_ = exec.Command("/usr/bin/osascript", "-e", alert, message).Run()
}
