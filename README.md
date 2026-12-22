<p align="center">
  <a href="https://jingluoyun-design.github.io/"><img src="docs/media/jingluoyun.png" width="88" height="88" alt="鲸落云 · Jingluoyun Design"></a>
</p>
<p align="center"><a href="https://jingluoyun-design.github.io/"><strong>鲸落云设计 · Jingluoyun Design</strong></a></p>

<h1 align="center">Everlight</h1>

<p align="center"><strong>English</strong> &nbsp;·&nbsp; <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">Tuck photos into a tree made of light. Open your hand to scatter the branches and reveal the pictures.</p>

<p align="center">
  <a href="https://jingluotan.github.io/everlight/"><strong>Open the studio</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/jingluotan/christmas-tree/releases/download/v1.0.0/Everlight-Publisher-v1.0.0.zip">Download Publisher</a> &nbsp;·&nbsp;
  <a href="docs/media/everlight-demo.mp4">Watch the demo</a> &nbsp;·&nbsp;
  <a href="#publish-a-phone-link">Share a gift</a> &nbsp;·&nbsp;
  <a href="LICENSE">AGPL-3.0 license</a>
</p>

<p align="center"><a href="docs/media/everlight-demo.mp4"><img src="docs/media/everlight-demo.gif" width="860" alt="Everlight growing into a tree, writing a card, revealing a photo and forming a heart"></a></p>

**Create on a computer.** Recipients can watch and interact on Windows, macOS, iOS and Android. The camera is optional. The gift opens in a browser, and recipients do not need Git, Node.js or a Cloudflare account.

| I want to… | Start here |
| --- | --- |
| Check who can see my photos | [Privacy and your photos](#privacy-and-your-photos) |
| Make a card without installing anything | [Open the desktop studio](https://jingluotan.github.io/everlight/) and [make a gift](#make-a-gift). |
| Run the studio or publish from my own computer | [Install the project](#run-locally). |
| Send an offline gift to a computer | Choose [Windows or macOS](#choose-an-export) and send the whole ZIP. |
| Share a link or QR code | Choose **Phone** and [publish the ZIP](#publish-a-phone-link) with your own Cloudflare account. |
| Open a gift someone sent me | See [viewing controls](#viewing-controls) and [hand gestures](#hand-gestures). |

## Privacy and your photos

**The official studio does not send your photos, messages or music to jingluoyun.** Selecting a file, previewing a gift and exporting a ZIP all happen in your browser. The creator receives no copy of your content through these steps. Camera frames are processed on your device.

- **Local drafts** can remain in this browser. Use **Clear photos** to remove draft photos. On a shared computer, save anything you need before clearing the studio's site data. This does not remove downloaded ZIPs or published gifts.
- **Publishing** is a separate step. It uploads the gift to the Cloudflare project you use. Its operator and anyone with the link or QR code can access the content. An unpublished ZIP contains your media too. Share it only with trusted recipients.
- **Custom orders** are different. If you send files or a ZIP directly to jingluoyun or another person to make or host a gift, that person receives the files you send. Agree on access and deletion before sharing.

## Run locally

Install [Git](https://git-scm.com/) and [Node.js](https://nodejs.org/) 22.12 or later, including npm. On Windows use PowerShell or Terminal. On macOS use Terminal.

```sh
git clone https://github.com/jingluotan/christmas-tree.git
cd christmas-tree
npm ci
npm run dev
```

Open the **Local** URL printed by Vite. The port may vary. Leave the terminal open while editing and press **Ctrl+C** to stop the server. On later visits, run `npm run dev` from the project directory. For **Download ZIP**, extract the source first, open the folder containing `package.json`, and start at `npm ci`.

### What comes with the clone?

| Component | Where it comes from |
| --- | --- |
| Desktop studio and gift viewer | [Studio](src/studio.js) and [viewer](src/gift-view.js) source, themes, fonts, carols and graphics are included. Vite builds the viewer runtime. |
| Gift ZIP reader and publisher | [publish-gift.bat](publish-gift.bat) and [publish-gift.mjs](scripts/publish-gift.mjs) use the [ZIP reader](scripts/publish/package-gift.mjs) to prepare web files. There is no separate decoder to download. |
| Desktop launchers | [launchers.zip](public/launchers.zip) contains the Windows x64 launcher and the universal Mac app. Only the selected launcher goes into each desktop gift. |
| Camera controls | The [hand model](public/vision/hand_landmarker.task) is included. During `npm ci`, [the setup script](scripts/copy-vision.mjs) copies MediaPipe's JavaScript and WebAssembly engines, including a non-SIMD fallback. The exporter bundles both variants. |
| Music, photos and sharing | Browsers decode images and audio. npm installs the ZIP, QR, poster and Wrangler tools. The first install needs internet access. |
| Your own data | Drafts, Cloudflare credentials, gifts and publishing records stay out of the clone. Use your own account for online publishing. |

## Make a gift

1. On a computer, open the studio and switch between **English** and **中文** if needed. Phones and tablets open the viewer.
2. Fill in **To**, choose a **Blessing** or write one, then add a **Signature**. The preview and gift open on the tree alone. Choose **Card**, swipe up on a phone or hold up three fingers to watch the message appear in English cursive or Chinese brush script.
3. Choose a text colour and a tree topper. Use a star, heart, snowflake or a custom silhouette.
4. Select **Add photos**. Each optional caption can contain up to 20 characters and appears below the enlarged picture.
5. Under **Gift defaults**, choose a palette, background and one of four carols. You can also upload a background and music. MP3 is a good choice across browsers.
6. Select **Preview show**, return to the studio, then select **Export gift** and the recipient's device.

Drafts are saved in this browser on this site. Local and hosted studios have separate storage. Keep the original photos, text and audio, especially if the browser reports that storage is unavailable.

## Choose an export

| Pick | Download | What the recipient opens |
| --- | --- | --- |
| Windows | `Everlight for Windows.zip` | Extract everything. Open `Everlight.exe` for camera gestures or `index.html` for mouse controls. |
| macOS | `Everlight for macOS.zip` | Extract everything. Open `Everlight.html` in a browser or `Everlight.app` for camera gestures. |
| Phone (iOS / Android) | `Everlight for web publishing.zip` | The creator publishes the ZIP. Send the resulting **HTTPS link or QR code**. It also opens on computers. |

Keep the extracted folder together. The desktop launchers serve the gift on a temporary local address. They are unsigned. If your system blocks a launcher, use the HTML file or a published link. See [offline launchers](docs/launcher.md). The exporter checks that the finished tree is visible before saving `poster-tree.png`.

## Publish a phone link

> **Privacy** · Anyone with the link or QR code can view and download the gift, including photos and audio. To deliver privately, send an offline ZIP directly. Publish only gifts you created or trust.

### Standalone Publisher

1. [Download Everlight Publisher v1.0.0](https://github.com/jingluotan/christmas-tree/releases/download/v1.0.0/Everlight-Publisher-v1.0.0.zip) and extract the tool into a folder you can keep. Leave your **Phone** gift ZIP compressed.
2. Open `Publisher.bat` on Windows x64 or `Publisher.command` on Mac. The first launch needs internet to prepare Node.js and install dependencies. No Git or manual setup is needed.
3. Choose **2** for a local preview or **1** to publish. Drop the gift ZIP into the window and press Enter. For a live link, confirm the upload, choose a new project name and authorize your own Cloudflare account. Find your link, QR code, poster and receipt beside the gift ZIP.
4. Keep the folder private. Back up `.gifts/` and `gift-host.json` together. If you already publish gifts, keep using your original folder or restore both before switching. Choose **3** to list gifts and **4** to take one down.

### From a source checkout

1. Complete [Run locally](#run-locally) through `npm ci`. You can publish a phone ZIP exported from either the online or local studio. Keep the ZIP outside the repository.
2. Sign in with [your own Cloudflare account](https://dash.cloudflare.com/). Use a dedicated Pages project for gifts. If you have existing gifts, restore the full `.gifts/` folder and `gift-host.json` before publishing on another computer.
3. **Windows** — drag the exported ZIP onto [publish-gift.bat](publish-gift.bat) in the cloned folder. Press Enter to skip the optional label. **macOS, Linux or Windows** — run the command below from the repository in a second terminal. Replace the example path with the actual ZIP path.

   ```sh
   npm run publish-gift -- "../Everlight for web publishing.zip"
   ```

4. On first use, accept the suggested project name or enter a unique name with lowercase letters, digits and hyphens. Authorize Wrangler in the browser when prompted. The script remembers your project in `gift-host.json` and `.gifts/state.json`. Leave [the example settings](gift-host.example.json) unchanged.
5. After the script verifies the URL, open the link yourself, then share it or the QR poster. The four files below appear next to the ZIP.

| Output | Use |
| --- | --- |
| `<name> - link.txt` | Copy the HTTPS link. |
| `<name> - QR.png` | Scan or send the QR code. |
| `<name> - poster.png` | Share a 1080 × 1620 tree poster with the code. |
| `<name>.everlight-link.json` | In the phone export dialog, choose **Import publication receipt** to view the link and QR. Only import your own receipt. |

### Rehearse, manage and remove gifts

A dry run writes files marked `preview` beside the ZIP without uploading or creating a receipt. The preview link is for testing only.

```sh
npm run publish-gift -- "../test-copy.zip" --dry-run
npm run unpublish-gift -- --list
```

Add `--label "Snow day" --days 90` when publishing to record a note and an expiry date. The default is 90 days. Expiry is a local reminder. A gift stays online until removed.

- Preview removal with `npm run unpublish-gift -- "GIFT_ID" --dry-run`. Replace `GIFT_ID` with the actual ID or link.
- Remove that gift with `npm run unpublish-gift -- "GIFT_ID"`, or use [unpublish-gift.bat](unpublish-gift.bat) on Windows. Use `npm run unpublish-gift -- --expired` only to remove **all** expired gifts.
- **Back up the entire `.gifts/` directory.** Every publish deploys the local site as a whole. Publishing from an empty copy can take earlier gifts offline. Removal also attempts to delete older project deployments.

See [the publishing guide in Chinese](docs/publish.md). The included publisher supports Cloudflare Pages. The COS adapter is unfinished.

## Viewing controls

Open a gift link in Safari on iPhone or Chrome on Android. Tap once if prompted to start the music. In WeChat, choose **··· → Open in Safari / Open in Browser** if the camera is unavailable. You can also stay in WeChat and use touch.

| Action | Mouse | Touch |
| --- | --- | --- |
| Turn the tree or carousel | Drag | Swipe sideways |
| Zoom | Scroll | Pinch with two fingers on the screen |
| Scatter the tree | Double-click | Double-tap |
| Enlarge a photo | Click the photo after scattering | Tap the photo |
| Read the card | Choose **Card** beside the hand icon | Swipe up to show and down to hide |

Use the heart, scatter and reset controls below the tree to change the scene. Gathering the tree does not automatically reopen a hidden card.

## Hand gestures

Tap the **hand** under the tree, allow camera access and hold a pose for about 0.3 seconds. Tap the hand again to stop. **Gesture guide** beside the logo shows animated examples. Video is processed on the device.

| Gesture | Effect |
| --- | --- |
| Open palm | Scatter the tree, or open a highlighted photo. |
| Fist | Gather the tree, or close a photo. While a photo is open, only the fist is active. |
| V sign | Form a heart with the particles. |
| Point with the index finger, thumb tucked | After scattering, raise your finger to start the cursor in the centre. Move it over a photo, then open your palm when it lights up. |
| Move one hand | Turn or tilt the tree, or spin the carousel. |
| Two hands, desktop | Spread apart to zoom in. Move together to zoom out. |
| Thumb and index finger, phone | Curl the other fingers. Spread to zoom in or pinch to zoom out, in front of the camera. |
| Index, middle and ring fingers | Show the handwritten card. Curl the fingers to hide it. |

## Troubleshooting

- **No editor** — use a desktop browser and the studio URL. A finished gift always opens in viewer mode.
- **PowerShell blocks npm.ps1** — use `npm.cmd ci` and `npm.cmd run dev` in your project folder.
- **Missing dependencies or gesture files** — run `npm ci` in the folder with `package-lock.json`. If installation scripts were disabled, run `node scripts/copy-vision.mjs` after installing dependencies. Restart the studio.
- **Export fails after an update** — keep the original tab open. Check that your draft and photos are present in a new tab before retrying. Clearing site data removes drafts.
- **A photo or audio file does not play** — try a JPEG or PNG photo and an MP3 track. Check that the browser can open the original file. Extract the whole ZIP before opening it.
- **Camera unavailable** — use an HTTPS link or the desktop launcher, allow the camera, and check the browser's site permissions. Directly opening an HTML file supports mouse and touch. Add `?debug=1` to a gift link to see the camera state, inference rate and recent gestures.
- **Publishing fails** — run `npm run publish-gift -- login` in the installed project, check the Pages project name, and keep each uploaded file below 25 MB.

## Development

```sh
npm test
npm run build
npm run preview
```

Open the preview URL printed by Vite. The production build uses `/everlight/` as its base path. Change [vite.config.js](vite.config.js) before hosting at a different path. The official site uses the maintainer-only `npm run deploy` command. Rebuilding [the launchers](docs/launcher.md) requires Go 1.24+ and Pillow. For synthetic gesture testing, `?debug=1` exposes `window.everlightInjectHands(hands)` for arrays of 21 hand landmarks.

## License and brand

Everlight is an original work by **jingluoyun** (<https://jingluoyun-design.github.io/>), released under the **GNU Affero General Public License v3.0 only** ([LICENSE](LICENSE)), with the additional terms in [NOTICE](NOTICE).

- **What you may do:** use, study, modify and share Everlight, including for commercial purposes.
- **What you must do:** if you distribute Everlight or a modified version, or run a modified version as a network service that other people use, you must publish the complete source code of your version under AGPL-3.0 and keep the copyright and licence notices.
- **Attribution:** modified versions must keep the in-app credit `"Everlight by jingluoyun"` and the opening `"Made by Jingluoyun"` title ([NOTICE](NOTICE), AGPL section 7(b)).
- **Brand and logo:** the **jingluoyun** / **鲸落云** name and logo are **not** licensed. You may not use them to brand your own product or suggest endorsement ([NOTICE](NOTICE), AGPL section 7(e)).
- **No warranty:** the software is provided as is, without warranty or liability, as stated in [LICENSE](LICENSE).
- **Third-party components:** third-party libraries, fonts, hand model, and music keep their own licenses. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
