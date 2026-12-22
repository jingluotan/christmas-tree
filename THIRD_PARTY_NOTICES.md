# Third-party notices

Everlight is licensed under the GNU Affero General Public License v3.0 only (see `LICENSE` and `NOTICE`). That license covers only Everlight's own code and assets. The components below keep their own licenses. Full license texts are in `public/licenses/` and `public/fonts/`, and every exported gift carries the applicable copies in its `licenses/` and `fonts/` folders.

## Shipped in the studio and in gifts

| Component | Use | License | Notice file |
| --- | --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) | 3D tree and scene rendering | MIT | `public/licenses/three.txt` |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) (`@mediapipe/tasks-vision` 0.10.32), including the WebAssembly runtimes | Hand tracking in the browser | Apache-2.0 | `public/licenses/mediapipe.txt` |
| MediaPipe Hand Landmarker model (`hand_landmarker.task`) | Hand landmark detection | Apache-2.0 ([model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20%28Lite_Full%29%20with%20Fairness%20Oct%202021.pdf)) | `public/licenses/mediapipe.txt` |
| [fflate](https://github.com/101arrowz/fflate) | Building gift ZIP files in the studio | MIT | `public/licenses/fflate.txt` |
| [harfbuzzjs](https://github.com/harfbuzz/harfbuzzjs) and [HarfBuzz](https://github.com/harfbuzz/harfbuzz) | Font subsetting in the studio | MIT / Old MIT | `public/licenses/harfbuzzjs.txt`, `public/licenses/harfbuzz.txt` |
| [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) stroke medians | Chinese handwriting animation | Arphic Public License (graphics derived from Arphic PL KaitiM GB and UKai) | `public/licenses/makemeahanzi.txt`, `public/licenses/arphic.txt` |
| Go runtime | Offline Windows and Mac launchers | BSD 3-Clause | `public/licenses/go.txt` |

## Fonts

| Font | License | Notice file |
| --- | --- | --- |
| Great Vibes (The Great Vibes Pro Project Authors) | SIL Open Font License 1.1 | `public/licenses/greatvibes.txt` |
| Slide Xia Xing 演示夏行楷 (The SlideFont Project Authors) | SIL Open Font License 1.1 | `public/licenses/slidefont-ofl.txt` |
| Cormorant Garamond (The Cormorant Project Authors) | SIL Open Font License 1.1 | `public/fonts/cormorantgaramond-OFL.txt` |
| DM Sans (The DM Sans Project Authors) | SIL Open Font License 1.1 | `public/fonts/dmsans-OFL.txt` |
| Tangerine (Toshi Omagari) | SIL Open Font License 1.1 | `public/fonts/tangerine-OFL.txt` |

## Music

The four carol recordings are original arrangements rendered for this project from public-domain melodies and dedicated to the public domain under CC0 1.0 (`public/licenses/cc0.txt`). Sources and details are in `docs/credits.md`.

## Build and publishing tools (not shipped in gifts)

| Tool | Use | License |
| --- | --- | --- |
| [Vite](https://github.com/vitejs/vite) and [esbuild](https://github.com/evanw/esbuild) | Build | MIT |
| [Wrangler](https://github.com/cloudflare/workers-sdk) | Uploading gift links to Cloudflare Pages | MIT OR Apache-2.0 |
| [qrcode](https://github.com/soldair/node-qrcode) | QR codes for gift links | MIT |
| [resvg-js](https://github.com/yisibl/resvg-js) | Rendering the QR poster | MPL-2.0 |
