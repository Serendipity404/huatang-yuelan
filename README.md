# 98堂预览

98堂 Discuz 论坛的用户脚本，由 **Serendipity404** 维护。适用于 `*.sehuatang.net` 和 `*.sehuatang.org` 的普通版块、搜索结果和原生手机版（`mobile=2`）。

## 安装

1. 在浏览器中安装 Violentmonkey。
2. 按[开发与构建](#开发与构建)生成 `dist/98tools.user.js`。
3. 在项目根目录运行以下命令，在同一台设备的浏览器打开 `http://127.0.0.1:8765/`，点击 `98tools.user.js` 并确认安装。需要 Python 3。

   ```bash
   python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
   ```

本版使用新的脚本命名空间。升级前请停用旧脚本，以免重复加载控件。脚本管理器中保存的设置可能需要重新配置。

### 手机 Firefox

在手机 Firefox 安装 Violentmonkey。如果电脑上已有 Android Platform Tools，可以开启并授权 USB 调试，通过 USB 使用电脑上已经启动的 HTTP 服务。在电脑的另一个终端运行以下命令，然后在手机上打开 `http://127.0.0.1:8765/` 并确认安装。

```bash
adb reverse tcp:8765 tcp:8765
```

安装结束后可关闭 HTTP 服务并执行 `adb reverse --remove tcp:8765`。手机端支持板块和搜索预览、两列图片布局、灯箱双指缩放与滑动切图。完整场景见[手机 Firefox 验证记录](docs/mobile-firefox-validation.md)。

## 功能

- 普通版块支持时间排序、隐藏置顶和版务帖、已读标记、图片及附件预览、无缝翻页和上次版块状态恢复。普通列表默认关闭无缝翻页。
- 搜索结果支持隐藏帖、板块过滤、图片和附件预览，以及默认开启的无缝翻页。结果缺少板块信息时，会从帖子预览中补全。
- 关键词可按全站或板块管理。命中任一关键词会隐藏对应帖子，设置保存在浏览器中。
- 图片预览可在脚本设置中关闭。脚本仍显示下载链接、附件和 TXT 预览，手机版保留论坛原生缩略图。
- 灯箱支持键盘和滚轮切换，图片代理失败时回退。TXT 预览支持编码识别和提取网盘、磁力链接，跨站预览使用脚本管理器的 `@connect *` 授权。
- 点击浮动页码可输入目标页码，按 Enter 跳转、按 Esc 取消。桌面版支持宽版状态恢复。

## 开发与构建

使用 Node.js 24 和 npm。测试使用 Vitest 与 jsdom。

```bash
npm ci
npm test
npm run build
```

构建会执行 Vue 和 TypeScript 类型检查，生成 `dist/98tools.user.js`。要调试开发版，运行 `npm run dev`，在同一台设备的浏览器打开 `http://127.0.0.1:5173/` 并安装开发脚本。切换开发版和正式版时，停用另一份脚本以避免重复加载。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
