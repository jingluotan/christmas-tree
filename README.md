# Everlight

Make a Christmas tree out of light. Hide photos among the branches, write a card in English or Chinese, and send it with music. Recipients can open the tree with a hand gesture, a mouse, or a touch screen.

**[Open the studio](https://jingluotan.github.io/everlight/)** · [Watch the demo](docs/media/everlight-demo.mp4) · [Publish a gift](#share-your-own-gifts-as-a-link) · [Noncommercial license](LICENSE)

[![Everlight demo](docs/media/everlight-demo.gif)](docs/media/everlight-demo.mp4)

Create on a **desktop**. View and interact on **Windows, macOS, iOS, or Android**. Camera controls are optional.

## Run locally

Install [Node.js](https://nodejs.org/) 22.12 or later and Git. Run these commands in a terminal.

```sh
git clone https://github.com/jingluotan/christmas-tree.git
cd christmas-tree
npm ci
npm run dev
```

Open the local URL printed by Vite on your computer. You can preview and export offline gifts without a hosting account. For a phone link, use your own Cloudflare Pages project.

## What it is

Choose what appears when someone opens your gift.

- An opening show: brand credit, a star that climbs a spiral to build the tree, a tree topper, and a card that writes itself stroke by stroke (English cursive and Chinese 行楷).
- Three tree shapes: tree, burst (a floating photo carousel), and heart.
- Optional photos with captions that float as glowing orbs after a burst. Tap or open a photo to see it full size.
- Four original carol recordings (CC0) or your own audio, a custom background image, colour palette, card ink colour, and tree topper (star, heart, snowflake, or custom drawing).
- A switchable English / 中文 interface.
- Optional local hand-gesture control using your camera via MediaPipe Hand Landmarker. No video leaves the device.

You can send the finished gift as a shareable link (for any phone or computer browser) or as an offline folder (Windows or Mac). Everything is built locally in your browser; photos, text, and audio stay on your device until you export or publish.

On a mouse, drag to orbit, scroll to zoom, and double-click to scatter. On touch devices, drag to turn, pinch with two fingers to zoom, and double-tap to scatter. On phones, swipe up to show the card and down to hide it.

## Hand gestures

Tap the hand button under the tree to turn on gesture control (your browser will ask for camera permission). Hold each still pose for about 0.3 seconds to trigger it.

On first load, a short hint appears next to the hand button: "Tap [hand] to control with hand gestures" / "点击 [手势图标] 开启手势控制". Click **Gesture guide / 手势说明** next to the logo to open an animated guide.

| Gesture | What it does | Desktop | Phone |
| --- | --- | --- | --- |
| Open palm (5 fingers) | Burst the tree into the photo carousel; if a photo is highlighted, open it | Yes | Yes |
| Fist | Gather back into the tree; close an open photo (only gesture that works inside a photo) | Yes | Yes |
| Peace / V (index + middle) | Form the heart shape | Yes | Yes |
| Point (index only, thumb tucked) | After a burst, move a cursor to highlight a photo; then open palm opens it | Yes | Yes |
| One hand moving | Rotate or tilt the tree; after a burst, spin the carousel (pointing selects instead) | Yes | Yes |
| Two hands apart / together | Zoom in / out | Yes | Yes, if the camera sees both hands (phones usually see one) |
| Pinch (thumb + index out, other three curled) | Spread to zoom in, close to zoom out (relative to the starting gap, smoothed and clamped; no rotation while pinching) | No (counts as point) | Yes |
| Three fingers (index + middle + ring) | Bring up the card and write it out again; curl the fingers (or hold any other pose ~0.3 s) to fade it away (stays open if the hand leaves frame) | Yes | Yes |

## Make a gift in the studio

The studio is for desktop browsers. Phones are for viewing gifts.

1. Open the studio at <https://jingluotan.github.io/everlight/> (or run `npm run dev` locally).
2. Enter the recipient name under **To**, choose a blessing template or write your own, and add a signature.
3. Pick a card ink colour and a tree topper.
4. Add photos (optional) and write a caption of up to 20 characters for each photo.
5. Optionally open **Gift defaults** to pick the colour palette, background (or upload a custom image), and music (or upload custom audio).
6. Click **Preview show** to watch the gift the same way the recipient will.
7. Click **Export gift** and choose where the recipient will open it: **Windows**, **macOS**, or **Phone (iOS / Android)**.

The studio saves your draft locally in the browser (form fields in local storage; photos and audio in IndexedDB). Nothing is uploaded by the studio.

## Export and opening the gift

Every export includes `poster-tree.png`, a still of the finished tree used to generate QR posters. If capture is incomplete, export stops and asks you to try again.

### Windows

Export gives a ZIP containing the gift folder (`index.html`, assets, photos, music, fonts, licenses, hand model) and `Everlight.exe`, an unsigned local launcher.

- Extract the full ZIP and keep all files in the same folder.
- Double-click `Everlight.exe`. It serves the gift locally on `http://127.0.0.1:<random port>/<token>/` so the camera works, opens Chrome or Edge in an Everlight profile so music autoplays, and stops after about 3 minutes without requests.
- Because the executable is unsigned, SmartScreen may warn you. Only if you trust the source, choose **More info → Run anyway**.
- Opening `index.html` directly (`file://`) works with mouse and touch, but browsers block the camera and hand model on `file://`.

### Mac

Export gives the same gift folder plus `Everlight.app` (universal Intel and Apple Silicon, unsigned and not notarized) and `Everlight.html`.

- Extract the full ZIP and keep all files together.
- Open `Everlight.html` in any browser to view with no Gatekeeper prompt.
- To use the camera offline, open `Everlight.app`. On first launch, use **right-click → Open** (macOS 13–14) or **System Settings → Privacy & Security → Open Anyway** (macOS 15+). Never run terminal commands to remove quarantine attributes. If macOS still refuses to open it, use `Everlight.html` or a published link instead.

### Phone (iOS / Android)

Export gives a lighter ZIP with no desktop launchers, built for publishing as a link (see below).

- **iPhone:** open the link in Safari. Tap to start (music starts), swipe up for the card, swipe down to hide it, and tap the hand button under the tree to allow the camera.
- **Android:** open the link in Chrome; controls work the same as on iPhone.
- **WeChat (iOS / Android):** the built-in browser often blocks camera and audio. The gift displays a guide pointing to **··· → Open in Safari / Open in Browser**. Choosing **Keep watching in WeChat** still plays with touch.

## Share your own gifts as a link

> **Sharing and privacy** — Publishing uploads the gift, including photos and audio, to your Cloudflare Pages project. Anyone with the link or QR code can view and download the content. For private delivery, send the offline ZIP directly to the recipient.

Use a dedicated Cloudflare Pages project for your gifts. Keep gifts and their generated files outside your source checkout. Only import receipts you created.

1. Follow [Run locally](#run-locally) to install the dependencies, including Wrangler.
2. For a new setup, leave [gift-host.example.json](gift-host.example.json) unchanged. The first publish writes your settings to the ignored `gift-host.json`. If you already publish gifts, keep the original `.gifts/` directory with its complete site and records.
3. Create a free Cloudflare account at <https://dash.cloudflare.com/sign-up> and verify your email.
4. Make a gift in the studio and export it for **Phone**.
5. Publish it:
   - **Windows:** drag the ZIP onto `publish-gift.bat`.
   - **Mac / Linux:** run `npm run publish-gift -- "<path to gift.zip or folder>"`.
6. On the first publish, the script asks for a Cloudflare Pages project name (it suggests `everlight-gifts-<4 random characters>`, using lowercase letters, digits, and hyphens) and saves it to `gift-host.json`. If you are not logged in, a browser window opens for Cloudflare login; click **Allow** (or run `npx wrangler login`, or `npm run publish-gift -- login`). If the `*.pages.dev` name is already taken, Cloudflare assigns a close variant and the script saves the real address in `.gifts/state.json`. Later publishes reuse that project without prompting.
7. Each gift is placed at an unguessable 20-character path (`https://<project>.pages.dev/<id>/`). The site root and unknown paths are blank, and pages carry `noindex`.

Next to your ZIP, publishing creates:

- `<name> - link.txt` — the gift URL.
- `<name> - QR.png` — QR code for the link.
- `<name> - poster.png` — a 1080 × 1620 poster with the recipient's tree, the QR code, a short scan prompt, and `"EVERLIGHT · MADE BY JINGLUOYUN"`.
- `<name>.everlight-link.json` — a receipt you can import in the studio export dialog to view the link and QR there.

### Expiry, dry runs, and removing gifts

- Set an expiry note in the local index with `--days N` (default is `defaultDays` in `gift-host.json`, `90`). Add `--label "note"` for a customer memo.
  ```bash
  npm run publish-gift -- "<gift.zip or folder>" [--label "note"] [--days 90] [--dry-run]
  ```
- `--dry-run` packs the gift and generates QR/poster files without uploading, and never asks for or saves a project name. Do not share dry-run links.
- Cloudflare does not enforce `--days` automatically. List or remove gifts with `unpublish-gift` (on Windows you can also use `unpublish-gift.bat`):
  ```bash
  npm run unpublish-gift -- --list
  npm run unpublish-gift -- <id or link>
  npm run unpublish-gift -- --expired
  ```
  Removing a gift redeploys the site and deletes older Cloudflare deployments (since older preview URLs also contained that gift).
- Each publish uploads the whole local `.gifts/site/` folder (Cloudflare only transfers new files). **Back up `.gifts/`** (index, state, and site). If you lose `.gifts/`, the next publish will remove earlier gifts from the site. Copy it with you when moving to another computer.

For the step-by-step guide in Chinese, see [docs/publish.md](docs/publish.md). Cloudflare Pages is the supported host. The COS adapter is an unfinished extension point.

## Troubleshooting

- **Export fails after a studio update.** Keep the original tab open. If the browser saved the draft, open the latest studio in a new tab and check the photos, captions and audio before retrying. If browser storage is unavailable, save your text and original media first. Clearing site data removes local drafts.

- **Camera not working:**
  - Make sure you opened the gift through a link (`https://`), `Everlight.exe` (Windows), or `Everlight.app` (Mac). Browsers block camera access and model loading on `file://`.
  - Allow camera permission when prompted, or re-enable it in your browser's site settings.
  - Inside WeChat, tap **··· → Open in Safari / Open in Browser** to enable camera and audio.
- **Debugging gestures (`?debug=1`):**
  - Append `?debug=1` to the studio URL or any gift URL to open a live diagnostics panel. It shows camera state, backend (SIMD or not), capture and inference fps, latency, hands seen, most frequent pose, latest geometry scores for every pose (`palm`, `three`, `peace`, `point`, `pinch`, `fist`; above `0.5` is a match), pinch gap and scale, and recent gesture events.
  - In `?debug=1` mode, `window.everlightInjectHands(hands)` feeds synthetic 21-point hand landmarks through the same path as the model for testing without a camera.

## Development

```bash
npm ci                            # Install locked dependencies and copy MediaPipe WASM files into public/vision/
npm run dev                       # Start Vite dev server for the studio
npm run build                     # Build production output into dist/
npm run preview                   # Serve the production build locally
npm test                          # Test camera, gestures, letters, export, posters and publishing
npm run publish-gift -- ...       # Publish a gift ZIP or folder to Cloudflare Pages
npm run unpublish-gift -- ...     # List or delete published gifts
python scripts/build-launchers.py # Rebuild public/launchers.zip (Go 1.24+, Pillow)
```

To host your own studio, serve the contents of `dist/` at `/everlight/` over HTTPS, or set the production base path in [vite.config.js](vite.config.js) before building. The project maintainer uses `npm run deploy` for the official site. It checks the GitHub account and repositories and requires a clean checkout of the published `main` commit.

## License and brand

Everlight is an original work by **jingluoyun** (<https://jingluoyun-design.github.io/>). All rights are reserved beyond the license below.

- **License:** source-available under the **PolyForm Noncommercial License 1.0.0** ([LICENSE](LICENSE)). **Non-commercial use only.** Any commercial use or commercial licensing requires written permission from jingluoyun.
- **Brand and logo:** the **jingluoyun** / **鲸落云** name and logo are trademarks of jingluoyun and are **not** licensed under `LICENSE`. Forks and redistributions must keep the credit line `"Everlight by jingluoyun. Original work, all rights reserved. Non-commercial use only."` and the opening `"Made by Jingluoyun"` title, and must not present the work as their own.
- **No warranty:** the software is provided as is, without warranty or liability, as stated in [LICENSE](LICENSE).
- **Third-party components:** third-party libraries, fonts, hand model, and music keep their own licenses. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
