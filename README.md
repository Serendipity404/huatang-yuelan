<p align="center">
  <img src="assets/icon.svg" width="104" alt="花堂悦览图标">
</p>
<h1 align="center">花堂悦览</h1>
<p align="center"><strong>98堂（原色花堂）论坛浏览增强脚本</strong></p>
<p align="center">把图文预览、无缝翻页、关键词过滤与手机适配，收进一个安静顺手的浏览器脚本里。</p>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f9a8d4?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/version-1.16.1-c4b5fd?style=flat-square" alt="Version 1.16.1">
  <img src="https://img.shields.io/badge/Node.js-24-6ee7b7?style=flat-square" alt="Node.js 24">
  <img src="https://img.shields.io/badge/userscript-Violentmonkey-ffe08a?style=flat-square" alt="Userscript">
  <a href="https://greasyfork.org/zh-CN/scripts/612498-huatang-yuelan"><img src="https://img.shields.io/badge/Greasy%20Fork-安装-f9a8d4?style=flat-square" alt="Greasy Fork"></a>
</p>
<p align="center">
  <img src="assets/hero.svg" alt="花堂悦览：98堂论坛浏览增强脚本" width="100%">
</p>

## 简介

**花堂悦览** 是一个面向 98堂 Discuz 论坛的用户脚本，由 **Serendipity404** 维护。它适用于 `*.sehuatang.net` 与 `*.sehuatang.org` 的普通版块、搜索结果页和原生手机版（`mobile=2`），在尽量不打扰原站布局的前提下，补上更顺手的浏览体验：

- 列表里直接预览首帖图片、附件和 TXT 文本，点击即可进入灯箱；
- 滚动到底自动续页，并处理重复帖子与已读状态；
- 全站或按板块管理关键词，搜索结果可按板块和隐藏帖过滤；
- 手机版提供双列图片布局、触屏灯箱和底部页码输入；
- 所有设置保存在浏览器本地，刷新或重新打开后继续生效。

> 本项目只增强页面浏览体验，不改变论坛的账号、积分与访问权限。需要登录、付费或特定权限的内容仍受原站规则限制。

## 界面与功能

<table>
  <tr>
    <td width="50%">
      <img src="assets/preview.svg" alt="图文预览与灯箱" width="100%">
    </td>
    <td width="50%">
      <img src="assets/scroll.svg" alt="无缝翻页与页码直达" width="100%">
    </td>
  </tr>
  <tr>
    <td>
      <img src="assets/filter.svg" alt="关键词与板块过滤" width="100%">
    </td>
    <td>
      <img src="assets/mobile.svg" alt="原生手机版适配" width="100%">
    </td>
  </tr>
</table>

### 图文预览与灯箱

- 普通版块与搜索结果都会在主题列表中展示首帖图片，支持设置每次展示 `3 / 4 / 5` 张预览图。
- 点击预览图打开灯箱，支持键盘方向键、滚轮、滑动切换，以及手机端的双指缩放与横滑切图。
- 图片代理不可用或加载失败时自动回退原图地址。
- 可在脚本设置中关闭图片预览；关闭后仍保留附件下载链接、TXT 预览等入口，手机版则保留论坛原生缩略图。

### 无缝翻页与页码直达

- 普通版块默认关闭无缝翻页，可在工具栏开启；搜索结果页默认开启。
- 滚动接近底部时自动加载下一页，自动去重并更新分页栏，末尾显示「已加载全部内容」。
- 加载失败时保留提示，继续滚动即可重试。
- 点击浮动页码可直接输入目标页码：`Enter` 跳转，`Esc` 取消；跳转后保留当前版块、排序与 `mobile=2` 参数。
- 普通版块支持时间排序、隐藏置顶和版务帖、自动标记最新帖已读、恢复上次版块状态。

### 关键词与板块过滤

- 关键词分为「全站通用」与「按板块」两类，全站词作用于所有版块及搜索页，板块词只影响对应板块。
- 支持批量粘贴关键词（每行一个，也可用空格、逗号分隔），命中任意关键词即隐藏对应帖子。
- 关键词与过滤设置保存在浏览器本地，关闭浏览器后仍然保留。
- 搜索结果支持隐藏帖过滤（含回复可见、权限不足等）和按板块隐藏，结果缺少板块信息时会从帖子预览中补全。

### 原生手机版适配

- 识别 `mobile=2` 的普通列表与搜索页，自动适配双列图片布局与紧凑操作栏。
- 灯箱支持触屏手势；视觉视口变化时设置弹窗自动收缩，软键盘弹出后输入框与保存按钮仍可达。
- 横屏下页码进入操作栏，不遮挡关键词管理等按钮；页面无横向溢出。

### 其他细节

- **TXT 附件预览**：识别常见编码，提取网盘与磁力链接，点击即可复制；跨站预览使用脚本管理器的 `@connect *` 授权。
- **已读标记**：在列表内直接标记或取消已读，不误触主题跳转；支持自动标记第一页最新帖。
- **宽版状态恢复**：桌面版恢复上次的宽版显示偏好。
- **图片加速**：脚本设置中可填写自建或公益图片代理地址，测试连通后再切换为代理加载。

## 安装

### 从 Greasy Fork 安装（推荐）

1. 在浏览器中安装 [Violentmonkey](https://violentmonkey.github.io/)（桌面版或手机 Firefox 均可）。
2. 打开 [Greasy Fork：花堂悦览](https://greasyfork.org/zh-CN/scripts/612498-huatang-yuelan)，点击「安装此脚本」。
3. 在脚本管理器中确认安装，并访问对应论坛页面。后续版本会在 GitHub Release 发布后自动同步到 Greasy Fork。

### 从 Release 手动安装

1. 打开项目的 [Releases](https://github.com/Serendipity404/huatang-yuelan/releases) 页面，下载最新的 `huatang-yuelan.user.js` 构建。
2. 在脚本管理器中确认安装，并访问对应论坛页面。

> 如果之前安装过旧版「98堂-预览」或 `98tools.user.js`，请先停用或移除旧脚本，再安装「花堂悦览」，避免重复加载控件。脚本沿用原命名空间与本地存储键名，原有列表偏好和关键词通常会保留。

### 从源码构建并本地安装

使用 Node.js 24 和 npm 构建：

```bash
npm ci
npm test
npm run build
```

构建会生成 `dist/huatang-yuelan.user.js`。在项目根目录启动本地 HTTP 服务，并在同一台设备的浏览器访问 `http://127.0.0.1:8765/`，点击 `huatang-yuelan.user.js` 并确认安装（需要 Python 3）：

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
```

### 手机 Firefox

在手机 Firefox 中安装 Violentmonkey。如果电脑上已有 Android Platform Tools，可开启并授权 USB 调试，通过 USB 复用电脑上的 HTTP 服务：

```bash
adb reverse tcp:8765 tcp:8765
```

安装完成后可关闭 HTTP 服务，并执行 `adb reverse --remove tcp:8765`。完整真机场景见 [手机 Firefox 验证记录](docs/mobile-firefox-validation.md)。

## 使用

安装脚本后刷新论坛页面，列表工具栏会多出花堂悦览的操作入口：

| 入口 | 作用 |
| --- | --- |
| ⚙️ 脚本设置 | 开关图片预览、选择预览张数、自动标记最新帖已读、配置图片代理并测试连通性 |
| 🔍 搜索结果过滤 | 设置是否过滤隐藏帖，勾选需要从搜索结果中隐藏的板块 |
| ⚡ 关键词管理 | 选择全站或具体板块，批量添加、查看、删除或清空关键词 |
| 浮动页码 | 点击输入目标页码，`Enter` 跳转，`Esc` 取消 |
| 已读按钮 | 标记或取消当前主题已读，不触发主题跳转 |

切换开发版和正式版时，请停用另一份脚本，以免控件重复加载。

## 兼容性与权限

- 匹配页面：`https://*.sehuatang.net/*`、`https://*.sehuatang.org/*`
- 支持场景：普通版块列表，包括时间排序视图；搜索结果页；原生手机版 `mobile=2`
- 运行时机：`document-start` 注入过滤逻辑，Vue 界面在 `DOMContentLoaded` 后挂载
- 脚本权限：`GM_getValue`、`GM_setValue`、`GM_xmlhttpRequest`
- 跨站权限：`@connect sehuatang.net`、`@connect sehuatang.org`、`@connect *`（用于图片代理与跨站附件预览）
- 脚本管理器：推荐 Violentmonkey；其他支持标准 UserScript 元数据的脚本管理器也可以尝试使用

## 开发与构建

本项目使用 Vue 3、TypeScript、Vite 与 `vite-plugin-monkey`，测试使用 Vitest 与 jsdom。

```bash
npm ci        # 安装依赖
npm test      # 运行全部测试
npm run build # 类型检查并构建 userscript
npm run dev   # 启动开发服务器
```

- 构建产物：`dist/huatang-yuelan.user.js`
- 开发调试：运行 `npm run dev` 后，在同一台设备的浏览器打开 `http://127.0.0.1:5173/` 并安装开发脚本。
- 持续集成：`.github/workflows/ci.yml` 会在推送与 PR 时执行 `npm ci`、`npm test` 与 `npm run build`。

### 目录结构

```text
├── assets/            # 图标与 README 插图（SVG）
├── docs/              # 真机验证记录
├── plans/             # 功能设计与发布准备记录
├── src/
│   ├── components/    # 设置、过滤、关键词、灯箱与文本预览界面
│   ├── features/      # 普通版/搜索页增强、翻页、关键词、阅读状态等逻辑
│   ├── services/      # 配置、抓取、附件、图片与缓存服务
│   └── styles/        # 预览与界面样式
├── tests/             # Vitest 单元与场景测试
├── vite.config.ts     # 构建与 userscript 元数据
└── README.md
```

## 许可证

本项目采用 [MIT 许可证](LICENSE)。

维护者：**Serendipity404**
