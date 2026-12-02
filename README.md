# 星夜二十一 · 给紫老头

一套纯前端、移动端优先的八幕互动生日贺卡，包含星空密码门、Three.js 粒子心形、3D 星星蛋糕、Canvas 2D 粒子烟花、全粒子烟花标题、图片拼贴、逐字祝福和音乐盒生日歌。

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
- 逐字动画、粒子标题、图片拼贴、音乐切换和主要交互位于 `script.js`、`firework-title.js` 与 `photo-gallery.js`。
- 烟花模块位于 `fireworks.js`，已经和主页面生命周期、视口可见性联动。
- 正式图片统一放在 `assets/photos/`，命名与顺序见该目录内的 README。
- 未来录音可加到 `assets/audio/`，并在对应 `<section>` 上增加 `data-voice="assets/audio/vo_02.mp3"`。页面会自动压低背景音乐。
- 开场至故事页的背景音乐由 `tools/generate-bgm.js` 自行合成，重新生成命令为 `node .\tools\generate-bgm.js`。
- 第八页流行风伴奏由 `tools/generate-pop-ending.js` 自行合成，文件为 `assets/audio/pop-ending.wav`；如要换成自己的流行音乐，保持文件名替换即可。

## 发布到 GitHub Pages

1. 在 GitHub 创建公开仓库 `starry-1202`。
2. 将本目录提交到 `main` 分支并推送。
3. 在仓库 Settings → Pages 中选择 `Deploy from a branch`，分支选 `main`，目录选 `/(root)`。
4. 等待部署完成后打开 `https://<你的用户名>.github.io/starry-1202/`。

仓库名包含暗号 `1202`，因此分享网址时会暴露这串数字；这是按当前方案故意保留的结果。
## 可选：部署到 Render

如果想改用 Render，不需要运行 Python。将本项目作为 **Static Site** 发布即可：

- Build Command：留空
- Publish Directory：`.`（项目根目录）
- 页面仍然是 HTML/CSS/JavaScript 版本，粒子烟花效果保持不变。
