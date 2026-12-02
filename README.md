# 星夜二十一 · 给紫老头

一套纯前端、移动端优先的八幕互动生日贺卡，包含星空密码门、Three.js 粒子心形、3D 星星蛋糕、Canvas 2D 粒子烟花、Q 版角色插画、逐字祝福、音乐盒生日歌和第八页流行风伴奏。

## 本地打开

双击 `open-card.cmd`。启动器会通过 Node.js 打开本地静态服务器，并自动在默认浏览器访问贺卡。

也可以在终端运行：

```powershell
node .\serve.js --open
```

不要直接双击 `index.html`：浏览器会限制本地 JavaScript 模块和 Three.js 的加载。

## 贺卡暗号

`1202`

密码仅用于私人贺卡的仪式感。纯前端代码无法提供真正的访问控制，公开 GitHub 仓库中的内容仍可被查看。

## 内容与素材

- 主文案、页面结构位于 `index.html`。
- 逐字动画、音乐切换和主要交互位于 `script.js`。
- 烟花模块位于 `fireworks.js`，已经和主页面生命周期、视口可见性联动。
- 当前 V1 插画位于 `assets/art/`，是可替换的 SVG 占位成稿。
- 如需换成豆包生成的透明 PNG，保留原文件名并更新 HTML 中的图片后缀即可；建议保持 4:5 竖版和至少 1200px 宽。
- 第三页的 `meeting.svg` 是优先留给你手绘的位置。
- 未来录音可加到 `assets/audio/`，并在对应 `<section>` 上增加 `data-voice="assets/audio/vo_02.mp3"`。页面会自动压低背景音乐。
- 开场至故事页的背景音乐由 `tools/generate-bgm.js` 自行合成，重新生成命令为 `node .\tools\generate-bgm.js`。\n- 第八页流行风伴奏由 `tools/generate-pop-ending.js` 自行合成，文件为 `assets/audio/pop-ending.wav`；如要换成自己的流行音乐，保持文件名替换即可。

## 发布到 GitHub Pages

1. 在 GitHub 创建公开仓库 `starry-1202`。
2. 将本目录提交到 `main` 分支并推送。
3. 在仓库 Settings → Pages 中选择 `Deploy from a branch`，分支选 `main`，目录选 `/(root)`。
4. 等待部署完成后打开 `https://<你的用户名>.github.io/starry-1202/`。

仓库名包含暗号 `1202`，因此分享网址时会暴露这串数字；这是按当前方案故意保留的结果。
