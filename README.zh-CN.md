<p align="center">
  <a href="https://jingluoyun-design.github.io/"><img src="docs/media/jingluoyun.png" width="88" height="88" alt="鲸落云 · Jingluoyun Design"></a>
</p>
<p align="center"><a href="https://jingluoyun-design.github.io/"><strong>鲸落云设计 · Jingluoyun Design</strong></a></p>

<h1 align="center">Everlight · 粒子圣诞树</h1>

<p align="center"><a href="README.md">English</a> &nbsp;·&nbsp; <strong>简体中文</strong></p>

<p align="center">把照片藏进一棵会发光的圣诞树。张开手掌，树枝散成星光，照片一张张浮现。</p>

<p align="center">
  <a href="https://jingluotan.github.io/everlight/"><strong>打开制作台</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/jingluotan/christmas-tree/releases/download/v1.0.0/Everlight-Publisher-v1.0.0.zip">下载独立发布工具</a> &nbsp;·&nbsp;
  <a href="docs/media/everlight-demo.mp4">完整演示</a> &nbsp;·&nbsp;
  <a href="#发布手机链接">生成礼物链接</a> &nbsp;·&nbsp;
  <a href="LICENSE">AGPL-3.0 许可</a>
</p>

<p align="center"><a href="docs/media/everlight-demo.mp4"><img src="docs/media/everlight-demo.gif" width="860" alt="圣诞树亮起、贺卡书写、粒子散开、照片展开和爱心重组的演示"></a></p>

**在电脑上制作，在 Windows、macOS、iPhone 或安卓手机上观看。** 收件人用浏览器就能打开成品，可用鼠标、触摸或摄像头手势操作，无需安装开发工具或注册账号。

| 你想做什么 | 从这里开始 |
| --- | --- |
| 了解谁能看到照片 | [个人隐私保护](#个人隐私保护) |
| 直接做一份礼物 | 用电脑打开[在线制作台](https://jingluotan.github.io/everlight/)，按[制作礼物](#制作礼物)操作。 |
| 在自己的电脑上运行制作台或生成链接 | 先[安装项目](#本地启动)。 |
| 发给用电脑的朋友 | [导出 Windows 或 macOS 离线包](#选择导出格式)，把整个 ZIP 发给对方。 |
| 分享手机链接或二维码 | 导出「手机」包，用自己的 Cloudflare 账号[发布手机链接](#发布手机链接)。 |
| 收到了礼物，想知道怎么玩 | 查看[观看与操作](#观看与操作)和[摄像头手势](#摄像头手势)。 |

## 个人隐私保护

**鲸落云（jingluoyun）不会通过官方制作台收集或保存你的照片、祝福和音乐。** 选择文件、预览和导出 ZIP 都在你的浏览器中完成。摄像头画面也在设备本地处理。

- **本地草稿**可能保留在当前浏览器。点「清空照片」可移除草稿中的照片。在共用电脑上，先保存需要的内容，再清除制作台的站点数据。已下载的 ZIP 和已发布的礼物需另行删除或下架。
- **主动发布**会把礼物上传到所用的 Cloudflare 项目。项目管理者和持有链接或二维码的人都能访问礼物内容。离线 ZIP 也含有照片，请只发给信任的收件人。
- **委托定制**时，如果你主动将照片或 ZIP 发给鲸落云或其他代制作、代发布人员，对方会收到你发送的文件。建议事先约定使用范围和删除时间。

## 本地启动

安装 [Git](https://git-scm.com/) 和 [Node.js](https://nodejs.org/) 22.12 或更新版本，保留随附的 npm。Windows 打开 PowerShell 或终端，Mac 打开「终端」，逐行执行下面的命令。

```sh
git clone https://github.com/jingluotan/christmas-tree.git
cd christmas-tree
npm ci
npm run dev
```

在电脑浏览器里打开终端显示的 **Local** 地址，端口以实际输出为准。制作时保留终端窗口，结束后按 **Ctrl+C** 停止。下次在项目目录运行 `npm run dev` 即可。

如果使用 GitHub 的 **Code → Download ZIP**，请先完整解压源码，在包含 `package.json` 的目录打开终端，从 `npm ci` 开始。源码 ZIP 和制作台导出的礼物 ZIP 用途不同。

### 克隆后有哪些工具

| 功能 | 文件和安装方式 |
| --- | --- |
| 电脑制作台和成品播放器 | 已包含[制作台](src/studio.js)、[播放器](src/gift-view.js)、主题、字体、音乐和图形素材。Vite 负责生成运行文件。 |
| 礼物 ZIP 解析与发布 | [publish-gift.bat](publish-gift.bat) 和[发布脚本](scripts/publish-gift.mjs) 会调用[解包程序](scripts/publish/package-gift.mjs)读取礼物并生成网页文件，无需另找解码器。 |
| Windows 和 Mac 启动器 | [launchers.zip](public/launchers.zip) 内含 Windows x64 启动器和兼容 Intel、Apple 芯片的 Mac 应用。导出时自动选用。 |
| 手势识别 | 仓库包含[手部识别模型](public/vision/hand_landmarker.task)。运行 `npm ci` 时，[安装脚本](scripts/copy-vision.mjs) 会复制 MediaPipe 的 JavaScript 和 WebAssembly 文件。导出包包含 SIMD 加速版和兼容版。 |
| 照片、音乐、二维码和海报 | 图片和音乐由浏览器解码。npm 负责安装 ZIP 处理、二维码、海报和 Wrangler 发布工具。首次安装需联网。 |
| 个人数据和账号 | 仓库不包含他人的草稿、照片、登录凭证或已发布礼物。生成线上链接时使用自己的 Cloudflare 账号。 |

## 制作礼物

1. 在电脑打开制作台，按需切换中文或英文。手机和平板进入观看模式。
2. 填写「收件人」，选择祝福模板或输入自己的文字，再填「署名」。预览和成品开场只展示圣诞树。点「贺卡」、在手机上滑，或伸出三指，祝福就会以英文花体或中文行楷逐字写出。
3. 选择文字颜色和「树顶装饰」。可以用星星、爱心、雪花，也可以上传自定义轮廓图。
4. 点「添加照片」，每张照片可配最多 20 个字符。收件人点开照片后，配文会显示在下方。
5. 在「礼物默认设置」中选择配色、背景和四首内置乐曲之一，也可以上传自定义背景与音乐。跨设备播放建议使用 MP3。
6. 点「预览演出」检查成品，返回制作台点「导出礼物」，按收件人的设备选择格式。

草稿保存在当前浏览器和站点中。本地制作台与在线制作台的草稿相互独立。保留原始文字、照片和音频，尤其是在页面提示「浏览器存储不可用」时。

## 选择导出格式

| 选择 | 下载文件 | 收件人怎么打开 |
| --- | --- | --- |
| Windows | `Everlight for Windows.zip` | 完整解压。双击 `Everlight.exe` 可用摄像头手势，直接打开 `index.html` 可用鼠标操作。 |
| macOS | `Everlight for macOS.zip` | 完整解压。双击 `Everlight.html` 用浏览器观看，需要摄像头手势时打开 `Everlight.app`。 |
| 手机（iOS / Android） | `Everlight for web publishing.zip` | 制作者先发布 ZIP，再发送 **HTTPS 链接或二维码**。电脑也能打开同一链接。 |

解压后请保留整个文件夹。电脑启动器会在本机创建临时访问地址。启动器未签名，如果系统阻止运行，可以使用 HTML 文件或线上链接。详情见[离线启动器说明](docs/launcher.md)。导出时制作台还会检查树是否渲染完整，保存海报用的 `poster-tree.png`。

## 发布手机链接

> **隐私提醒**　发布后，拿到链接或二维码的人都能查看和下载礼物中的照片与音频。如需私下交付，直接发送电脑离线包。只发布自己制作或确认可信的礼物。

### 独立发布工具

1. [下载 Everlight Publisher v1.0.0](https://github.com/jingluotan/christmas-tree/releases/download/v1.0.0/Everlight-Publisher-v1.0.0.zip)，把工具解压到能长期保留的目录。制作台导出的「手机」礼物 ZIP 保持压缩状态。
2. Windows x64 打开 `Publisher.bat`，Mac 打开 `Publisher.command`。首次启动需联网，工具会自动准备 Node.js 和依赖，无需安装 Git 或克隆仓库。
3. 选 **2** 本地试打包，或选 **1** 正式发布。把礼物 ZIP 拖入窗口，按回车。正式发布时确认上传，首次选择全新的项目名，按提示授权自己的 Cloudflare 账号。链接、二维码、海报和回执保存在礼物 ZIP 旁。
4. 妥善保管工具目录，一起备份 `.gifts/` 和 `gift-host.json`。如果之前已经发布过，请继续用原目录，或先完整恢复两份记录。选 **3** 查看清单，选 **4** 下架礼物。

### 使用源码发布

1. 按[本地启动](#本地启动)完成到 `npm ci`。在线制作台和本地制作台导出的手机包都能用。把礼物 ZIP 存到源码目录以外。
2. 登录[自己的 Cloudflare 账号](https://dash.cloudflare.com/)，为礼物使用独立的 Pages 项目。如果是换电脑，先恢复原来的完整 `.gifts/` 和 `gift-host.json`，再发布。
3. **Windows** 用户把导出的礼物 ZIP 拖到项目根目录的 [publish-gift.bat](publish-gift.bat) 上。备注可以直接回车跳过。**Mac、Linux 或 Windows** 用户也可以在项目目录另开一个终端，运行下面的命令。引号内替换成实际的 ZIP 路径。

   ```sh
   npm run publish-gift -- "../Everlight for web publishing.zip"
   ```

4. 首次使用时按回车接受建议的项目名，或输入由小写字母、数字和连字符组成的独立名称。浏览器弹出 Wrangler 授权时，核对账号并点 **Allow**。脚本将项目设置保存在 `gift-host.json` 和 `.gifts/state.json`，无需修改[配置模板](gift-host.example.json)。
5. 脚本验证链接后，先自己打开检查，再把链接或二维码发给收件人。ZIP 旁边会生成四份文件。

| 文件 | 用途 |
| --- | --- |
| `文件名 - link.txt` | 复制里面的 HTTPS 链接。 |
| `文件名 - QR.png` | 扫码打开礼物，也可以单独发送。 |
| `文件名 - poster.png` | 带圣诞树和二维码的 1080 × 1620 分享海报。 |
| `文件名.everlight-link.json` | 在手机导出弹窗点「导入发布回执」，查看链接和二维码。只导入自己生成的回执。 |

### 试打包、管理和下架

第一条命令只在 ZIP 旁生成带 `preview` 标记的预览文件，不上传、不生成正式回执。预览链接不能对外分享。第二条命令列出本机保存的发布记录。

```sh
npm run publish-gift -- "../test-copy.zip" --dry-run
npm run unpublish-gift -- --list
```

发布时可在命令末尾加 `--label "冬日贺卡" --days 90` 设置备注和有效期提示。默认记录 90 天，到期后需手动下架。

- 将 `GIFT_ID` 替换成礼物编号或链接。运行 `npm run unpublish-gift -- "GIFT_ID" --dry-run` 预览要下架的礼物。
- 确定后运行 `npm run unpublish-gift -- "GIFT_ID"` 下架单份礼物。Windows 也可以双击 [unpublish-gift.bat](unpublish-gift.bat)。仅在需要批量下架**全部过期礼物**时使用 `npm run unpublish-gift -- --expired`。
- **请备份整个 `.gifts/` 文件夹。** 每次发布都会部署本地保存的整套礼物站点。用空目录发布可能让之前的链接失效。下架时脚本也会尝试删除项目的旧部署。

详细步骤见[发布说明](docs/publish.md)。当前发布工具支持 Cloudflare Pages，COS 适配器尚未完成。

## 观看与操作

iPhone 建议用 Safari，安卓建议用 Chrome。页面提示时轻点一次开始播放音乐。如果微信限制摄像头，点右上角「···」选择在 Safari 或浏览器中打开。留在微信里也可以触摸操作。

| 动作 | 鼠标 | 触屏 |
| --- | --- | --- |
| 旋转树或相册 | 拖动 | 左右滑动 |
| 缩放 | 滚轮 | 屏幕上双指开合 |
| 散开 | 双击 | 双击 |
| 查看大图 | 散开后点击照片 | 轻点照片 |
| 阅读贺卡 | 点手形图标旁的「贺卡」 | 上滑显示，下滑收起 |

树下的按钮可以切换爱心、散开和重置视角。重新聚成树时，已经收起的贺卡不会自动弹出。

## 摄像头手势

点树下的**手形按钮**，允许摄像头权限。摆好动作后停留约 0.3 秒。再点一次可关闭摄像头。左上角「手势说明」里有动画示范，视频在设备本地处理。

| 动作 | 效果 |
| --- | --- |
| 张开手掌 | 树散开，已有高亮照片时打开照片。 |
| 握拳 | 重新聚成树，或关闭大图。查看大图时只有握拳生效。 |
| 食指和中指比 V | 粒子组成爱心。 |
| 只伸食指，拇指收起 | 散开后抬起食指，光标从屏幕中央开始。移到照片上，等它高亮后张掌打开。 |
| 单手移动 | 旋转、俯仰，或转动相册。 |
| 电脑上双手开合 | 两手分开放大，靠近缩小。 |
| 手机上拇指和食指开合 | 面对摄像头，收起其余三指。两指张开放大，靠近缩小。 |
| 伸出食指、中指和无名指 | 贺卡逐字显现，手指收回时淡出。 |

## 常见问题

- **没看到制作台**　请在电脑浏览器打开制作台地址。收件人拿到的成品链接只有观看和操作功能。
- **PowerShell 提示禁止运行 npm.ps1**　在项目目录改用 `npm.cmd ci` 和 `npm.cmd run dev`。
- **提示缺少依赖或手势文件**　在有 `package-lock.json` 的目录运行 `npm ci`。如果安装时禁用了脚本，安装完成后再运行 `node scripts/copy-vision.mjs`，然后重启制作台。
- **更新后提示无法打包**　先保留当前标签页。另开新版制作台，确认草稿和照片都在后再试。清除站点数据会删除本地草稿。
- **照片或音乐无法播放**　先确认浏览器能打开原文件。可换用 JPEG、PNG 和 MP3。离线包需完整解压后再打开。
- **摄像头无反应**　使用 HTTPS 链接或电脑启动器，检查浏览器摄像头权限。直接打开 HTML 时请使用鼠标或触摸。礼物链接末尾加 `?debug=1` 可查看摄像头状态、识别帧率和最近触发的手势。
- **生成链接失败**　在项目根目录运行 `npm run publish-gift -- login`，确认 Pages 项目名，检查单个上传文件是否小于 25 MB。

## 开发与验证

```sh
npm test
npm run build
npm run preview
```

打开 Vite 打印的预览地址。生产构建默认使用 `/everlight/` 路径。部署到其他路径时先修改 [vite.config.js](vite.config.js)。`npm run deploy` 供官方站点维护者使用。自行[重建启动器](docs/launcher.md)才需要 Go 1.24+ 和 Pillow。开启 `?debug=1` 后，可调用 `window.everlightInjectHands(hands)`，用每只手 21 个关键点的模拟数据测试手势。

## 许可和品牌

Everlight 由 [鲸落云设计 · jingluoyun](https://jingluoyun-design.github.io/) 原创，依照 [GNU Affero 通用公共许可证第 3 版（AGPL-3.0-only）](LICENSE) 开源，并附有 [NOTICE](NOTICE) 中的补充条款。

- **可以做什么**　免费使用、研究、修改和分享，也可以用于商业用途。
- **必须做什么**　分发 Everlight 或其修改版，或把修改版作为网络服务提供给他人使用时，须以 AGPL-3.0 公开该版本的完整源码，并保留版权和许可声明。
- **署名**　修改版须保留页面中的 “Everlight by jingluoyun” 署名和开场的 “Jingluoyun 出品” 标题（见 [NOTICE](NOTICE)，AGPL 第 7(b) 条）。
- **品牌和 Logo**　jingluoyun、鲸落云的名称和标识不在许可范围内，不得用于你自己的产品品牌，也不得暗示获得认可（见 [NOTICE](NOTICE)，AGPL 第 7(e) 条）。
- **免责声明**　按许可文本原样提供，不作任何担保。具体条款以 [LICENSE](LICENSE) 为准。
- **第三方组件**　依赖库、字体、手势模型和音乐各自适用原有许可，详见[第三方声明](THIRD_PARTY_NOTICES.md)。
