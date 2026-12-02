# 星夜二十一 · 给紫老头

一套纯前端、移动端优先的八幕互动生日贺卡。项目只使用 HTML、CSS 和 JavaScript，可直接部署到 GitHub Pages，不依赖 Python、Pygame 或后端服务。

## 目录结构

```text
index.html
css/style.css
js/main.js
js/particles.js
js/fireworks.js
js/firework-title.js
js/photo-gallery.js
js/particle-utils.js
images/
onlyone.mp3
fonts/
```

`onlyone.mp3` 由项目中的 OGG 源文件转码为 192kbps、44.1kHz、双声道 MP3。原始 OGG 不参与网页加载。

## 本地打开

双击 `open-card.cmd`，或运行：

```powershell
node .\serve.js --open
```

不要直接双击 `index.html`，浏览器会限制本地 ES Module、音频拖动和 Three.js CDN 模块的加载。

## 用手机预览

1. 手机和电脑连接同一个 Wi-Fi。
2. 双击 `open-card.cmd`，保持命令窗口开启。
3. 命令窗口会显示类似 `http://10.105.200.72:4173/` 的手机访问地址。
4. 在手机浏览器输入该地址。
5. 如果无法连接，请在 Windows 防火墙提示中允许 Node.js 访问“专用网络”。

这个地址只在同一局域网、电脑和启动器保持运行时有效。正式分享请使用部署后的 GitHub Pages 地址。

## 贺卡暗号

`1202`

密码只用于私人贺卡的仪式感。纯前端代码无法提供真正的访问控制。

## 页面与图片

图片由“紫老头”六个子文件夹按文件名时间升序复制而来，只读取了这些子文件夹：

- `birthday-01.png` 至 `birthday-06.png`：6 张，围绕中央粒子蛋糕
- `meeting-01.png` 至 `meeting-02.png`：2 张
- `joy-01.png` 至 `joy-04.png`：4 张
- `health-01.png` 至 `health-03.png`：3 张
- `exam-01.png` 至 `exam-03.png`：3 张
- `cute-01.png` 至 `cute-04.png`：4 张

图片按原始宽高比等比缩放，使用 `object-fit: contain`，不会裁切或拉伸。点击图片可以全屏查看。

## 音乐与烟花

- 密码正确后，Only One 从开头播放，不循环。
- 进入最后一页时跳转到 `67` 秒副歌，`seeked` 后同步启动烟花。
- 再次进入最后一页会重新跳到 67 秒并重启烟花。
- 右下角按钮控制全局静音；浏览器拦截自动播放时会出现手动播放按钮。
- Three.js 0.160.0 通过 jsDelivr CDN 加载，用于首页星空和粒子图形。
- 烟花和粒子蛋糕使用 Canvas 2D 原生 JavaScript 绘制。

## 发布到 GitHub Pages

1. 在 GitHub 创建公开仓库 `starry_1202`。
2. 将本目录提交到 `main` 分支并推送。
3. 打开 Settings → Pages，选择 `Deploy from a branch`。
4. 分支选择 `main`，目录选择 `/(root)`，保存。
5. 最终链接：`https://你的用户名.github.io/starry_1202/`。

Three.js 使用 CDN，因此访问者打开页面时需要联网。
