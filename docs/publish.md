# 用链接发送礼物（Cloudflare Pages）

发布会把礼物、照片和音乐上传到你自己的 Cloudflare Pages 项目。每份礼物使用随机的 20 位地址，
持有链接或二维码的人都能查看和下载内容。需要私下传递时，直接发送电脑离线包。
请为礼物使用独立的 Pages 项目，保管好原来的 `.gifts/` 文件夹。COS 适配器尚未实现。

## 一次性准备

1. 在电脑安装 Node.js 22.12 或更新版本，按 [README](../README.md#run-locally) 下载代码，
   在仓库根目录运行 `npm ci`。在 <https://dash.cloudflare.com/sign-up> 注册并验证邮箱。
2. 登录 Wrangler（只需一次）：双击仓库里的 `publish-gift.bat` 发布第一份礼物时，如果还没登录，
   会自动弹出浏览器，点击 **Allow / 允许** 即可。也可以手动在仓库目录运行：
   `node node_modules/wrangler/bin/wrangler.js login`（电脑上装了 Node 时也可以用 `npx wrangler login`）。
3. 第一次发布时，脚本会询问 Pages 项目名（默认建议 `everlight-gifts-` 加 4 位随机字符），
   保存到 `gift-host.json` 并自动创建项目。如果名字已被占用，Cloudflare 会分配一个相近的地址，
   脚本会自动记住真实地址（`.gifts/state.json`）。已经发布过的电脑会继续使用记住的项目，不再询问。

> 仓库提供 `gift-host.example.json` 作为模板。个人设置自动写入 `gift-host.json`，不会随源码提交。

## 发布一份礼物

1. 在电脑制作台点「导出礼物」，选择「手机（iOS / Android）」，将得到的 ZIP 存在仓库之外。
2. 把这个 ZIP（或解压后的文件夹）**拖到 `publish-gift.bat` 上**；或者双击后把 ZIP 拖进窗口再按回车。
3. 输入客户备注（可留空，直接回车）。
4. 发布成功后，ZIP 旁边会生成四个文件。以 `小星.zip` 为例
   - `小星 - link.txt`：礼物链接
   - `小星 - QR.png`：二维码
   - `小星 - poster.png`：带圣诞树的二维码海报（「扫码打开你的圣诞礼物」）
   - `小星.everlight-link.json`：导入制作台查看链接和二维码的回执。仅导入自己生成的回执。

命令行等价写法：

```
npm run publish-gift -- "D:\订单\小星.zip" --label "小星 12月" --days 90
npm run publish-gift -- "D:\订单\小星.zip" --dry-run   # 只打包和生成二维码，不上传
```

加 `--dry-run` 只在本地试打包，生成的链接不能发给收件人。`--days` 只记录到期时间，默认 90 天，到期后需手动下架。

## 查看与删除礼物

- 双击 `unpublish-gift.bat`：先列出所有已发布的礼物（编号、备注、日期、链接），
  输入礼物编号或链接即可删除；输入 `expired` 会删除所有已过期的礼物。
- 命令行：

```
npm run unpublish-gift -- --list
npm run unpublish-gift -- k3v9xxxxxxxxxxxxxxxx
npm run unpublish-gift -- --expired
```

删除时会重新部署网站并删除旧的部署版本（旧版本的预览地址里也有这份礼物）。
如果提示无法列出旧部署，请到 Cloudflare 后台 → Workers & Pages → 你的项目 → Deployments
手动删除旧部署。

## 本地记录

所有记录都只保存在本机的 `.gifts/` 文件夹（不会提交到 Git）：

- `.gifts/index.json`：礼物编号、客户备注、链接、创建时间、到期时间
- `.gifts/state.json`：发布项目和站点地址
- `.gifts/site/`：当前已发布的全部礼物（每次发布会把整个文件夹上传，Cloudflare 只上传新增的文件）

请不要删除 `.gifts/`，否则下一次发布会把之前的礼物从网站上移除。换电脑时把它一起复制过去。

## 手机上打开

拖动旋转、双指缩放、双击散开。上滑查看贺卡，下滑收起。点左上角「手势说明」查看动作，点树下的小手开启或关闭摄像头。微信限制摄像头时，请在 Safari 或 Chrome 中打开同一链接。链接末尾加 `?debug=1` 可查看本地识别状态。
