# Offline launchers

Links are now the main way to deliver a gift (see [publish.md](publish.md)); the offline ZIP and its launchers remain for recipients who want the folder or hand gestures.

Extract the entire ZIP with **Extract All** on Windows or Archive Utility on macOS. Keep the Everlight folder together, then double-click **Everlight.exe** or **Everlight.app**. If Mac asks for a folder, select the extracted **Everlight** folder that contains `index.html`. In the browser, select the hand icon, choose **Enable camera**, and allow camera access.

Both launchers use a temporary local address beginning with `http://127.0.0.1:`. If Chrome or Edge is installed, the launcher opens it in a dedicated Everlight profile with `--autoplay-policy=no-user-gesture-required`, so the music starts by itself; otherwise it uses the default browser, where the gift may ask for one click (“Click to open your gift”) before the music and the tree start together. The launcher chooses an available port and a fresh private URL for each run. It serves the gift’s assets only to the local computer, with no Internet connection, uploads, administrator access, or extra runtime. After three minutes without requests from the gift, the launcher shuts down. Reopen the tree launcher to start again.

You can open the extracted `index.html` for mouse controls if your system blocks the launcher. Leave system protections enabled. The Windows executable has no publisher signature. The universal Mac bundle has no Developer ID or notarization and may be blocked for downloaded ZIPs. Run the app only if macOS allows it. The folder picker is for cases where macOS runs the app from a different location. [Apple on Gatekeeper](https://support.apple.com/en-us/102445), [Apple on App Translocation](https://developer.apple.com/documentation/fileprovider/nsfileprovidererror/providertranslocated)

## Build and verify

Generate `public/launchers.zip` with Go 1.24+ and Pillow using `python scripts/build-launchers.py`. The script cross-compiles Windows x64 and two Mac slices (Intel and Apple Silicon) and builds a universal Mach-O. Both launcher entries carry UNIX mode `0755` in the ZIP.

For a Mac check, download the ZIP as a recipient would and extract it in Finder under a path containing spaces and Chinese characters. Set Safari as the default browser, then open the tree app. If prompted, select the extracted Everlight folder. When allowed by macOS, the app should open a new loopback URL in Safari. Enable camera from the hand dialog, check that hand motion moves the tree, and stop the camera. Repeat with Chrome as the default browser. Also check one camera denial and open `index.html` to confirm the mouse fallback. If Gatekeeper blocks the downloaded bundle, record the exact message and use `index.html`. Repeat the app launch on both Intel and Apple Silicon if available.

## 离线启动

请先完整解压 ZIP 压缩包，并将所有文件保留在同一个 Everlight 文件夹。Windows 双击 **Everlight.exe**，Mac 双击 **Everlight.app**。若 Mac 提示选择文件夹，请选包含 `index.html` 的解压后 Everlight 文件夹。在浏览器中点击手势图标，选择 **启用摄像头** 并允许访问。

启动器会在默认浏览器打开以 `http://127.0.0.1:` 开头的临时本机地址。播放和手势识别均在本机运行，无需联网、管理员权限或安装其他软件，也不会上传照片或视频。页面停止访问约三分钟后，启动器会自动关闭。再次使用时请重新打开圣诞树启动器。

若系统阻止启动器，请保持安全防护开启，并用浏览器打开解压后的 `index.html` 使用鼠标控制。

## Mac browser launch

On macOS the launcher starts Chrome or Edge through LaunchServices (`open -na "<browser>.app" --args --user-data-dir=… --app=http://127.0.0.1:<port>/<token>/`) instead of running the browser binary itself. A browser started as a child of the unsigned launcher would make the launcher the responsible process for the camera request; the launcher has no camera usage description, so macOS would end the browser when the camera turns on. Started through `open`, the browser asks for the camera under its own name. Without Chrome or Edge, `open` hands the address to the default browser, usually Safari.

`http://127.0.0.1` is a potentially trustworthy origin, so `window.isSecureContext` is true and `getUserMedia` is allowed there. A "Not secure" label next to an `http://` address is Chrome's generic HTTP badge, not a block; the `--app` window has no address bar, so the badge does not appear.

## Why the camera needs the launcher

Opened as `file://`, Safari treats the page as an insecure context and blocks `getUserMedia`, and Chrome treats the folder as an opaque origin, so it refuses to fetch the hand model, the WebAssembly runtime and the worker. The launcher serves the same files from `http://127.0.0.1`, which browsers treat as a secure origin, so both work. Opened as `file://`, the gesture dialog explains this and mouse controls still work.

## Mac test steps

1. Download a fresh Mac export ZIP in Safari, then double-click it in Downloads. Move the extracted **Everlight** folder to a path with spaces and Chinese, for example `~/Desktop/圣诞 礼物/`.
2. Double-click **Everlight.app**. On macOS 15+ the first launch shows “Apple could not verify…”: choose **Done**, open **System Settings → Privacy & Security**, scroll down, click **Open Anyway** next to Everlight, and confirm. On macOS 13–14, right-click the app → **Open** → **Open**.
3. If macOS asks for a folder (App Translocation), choose the extracted Everlight folder that contains `index.html`.
4. Expected: Chrome or Edge (if installed) or the default browser opens `http://127.0.0.1:<port>/<token>/`; the music fades in and the tree builds alone, centred, then a floating handwritten letter appears on the right.
5. Click the hand icon → **Enable camera** → allow. Move one hand left and right: the tree should turn the same way. Then stop the camera.
6. Repeat once with Safari as the only browser (or quit Chrome and Edge) and check the camera again.
7. Double-click `index.html` directly: mouse controls work; the hand dialog says to use the tree launcher.
8. If macOS still refuses the app after **Open Anyway** (for example it says the app “is damaged”), do not bypass Gatekeeper: open `index.html` for mouse controls, and report the exact message and the Mac model (Intel or Apple Silicon).
