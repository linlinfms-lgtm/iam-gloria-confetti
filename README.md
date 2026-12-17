# I AM GLORIA · 邓紫棋巡演彩带收集图鉴

一个专为 G.E.M. 邓紫棋《I AM GLORIA》世界巡演打造的**彩带收集与置换管理 Web 应用**。采用现代 ins 极简美学与 Apple iOS 26/27 Liquid Glass（液态玻璃）交互风格，零构建依赖，支持电脑、平板与手机端自适应，数据全部保存在用户本地浏览器（`localStorage`）。

支持三种用法：**电脑直接打开网页**、**手机添加到主屏幕当离线 PWA 用**、以及可选的**安卓 APK 安装包**（内置全部图鉴，完全离线，支持系统分享面板导出/分享海报与备份）。

## ✨ 核心功能

- **实时总览看板（Liquid Glass 风格）**
  - 动态统计已收集款数 / 总款数与总体集齐率进度条
  - 统计累计持有总张数与多余可换总张数（自动汇总每款 `数量 - 1`）
  - 呼应彩带 4 大主色（霓虹蓝、珍珠银白、樱花粉、星光紫）的独立进度胶囊，点击即可联动筛选
- **内置 42 款巡演彩带矢量印刷级高清图鉴**
  - **图案与特别纪念款（16 款）**：按相同图案自动分组对照不同配色（钻石爱心 G.E.M.、HAPPY NEW YEAR、G.E.M. 经典大字、生日蛋糕与手写体系列、100 场纪念款、182 场收官纪念款、I AM GLORIA 光芒款）
  - **城市限定感谢款（26 款）**：还原 `THANK YOU [CITY] / 谢谢[城市]` 巡演纪念蓝色限定排版
- **多张动态数量管理 & 来源备注**
  - 支持 `-` / `+` 快速增减，或直接点击数字手动输入任意非负整数
  - 自动高亮三态：**未收集（低饱和雾态）→ 已收集（全彩点亮）→ 多张可换（`×N` 紫粉角标 + `可换 N-1 张`）**
  - 点击任意彩带可记录来源/场次、品相与补充备注，支持上传替换自己的实拍图
- **双视图切换 + 多维筛选搜索**
  - **分类图鉴视图（默认）**：按颜色、状态筛选，支持中英文城市名/图案名/备注实时搜索
  - **7×6 图鉴陈列墙视图**：严格按 `1-1` 至 `7-6` 坐标还原标准 7 行 × 6 列陈列网格
- **实用工具箱**
  - **📷 图鉴截图（2× Retina 高清海报）**：一键生成 `1520px` 宽高清 PNG（支持 7×6 全图鉴墙 / 可换欠缺对比图 / 仅晒已收集 3 种模板，珠光浅色 / 星夜深色双主题、自定义昵称水印，支持直接下载 PNG、复制图片发微信/小红书、或纯净全屏截图）
  - **📋 换彩带文案生成器**：一键生成适配小红书 / 微博 / 粉丝群的【我有重复可换】与【我缺求收/求换】纯文本
  - **➕ 自定义新增彩带**：支持自由添加 42 款之外的新场次或特别纪念款
  - **💾 JSON 数据备份与恢复**：支持一键导出/导入 `.json` 备份文件，换手机或换浏览器也不丢数据

## 🚀 在线访问 / 部署（GitHub Pages）

线上地址：https://linlinfms-lgtm.github.io/iam-gloria-confetti/

本项目为纯静态前端网页，无需任何构建步骤。若需要在新仓库重新启用 Pages，按以下 3 步即可免费上线：

1. 打开你的 GitHub 仓库页面，点击顶部 **Settings** → 左侧 **Pages**；
2. 在 **Build and deployment → Source** 选择 **Deploy from a branch**；
3. **Branch** 选择 `main`、文件夹选择 `/ (root)`，点击 **Save**。等待约 30～60 秒，即可通过 https://linlinfms-lgtm.github.io/iam-gloria-confetti/ 在手机和电脑随时访问。

> 💡 **个人数据迁移提示**：所有人的收集记录均各自保存在当前设备的浏览器 `localStorage` 中，不会上传到服务器。如果你之前在本地记录过数据，打开上线后的网址，点击右上角 **导出/导入备份图标 → 选择文件导入** 本地备份的 `.json` 文件即可瞬间恢复。

## 📲 手机离线使用（PWA · 添加到主屏幕）

仓库已包含 `manifest.webmanifest`、离线缓存 `sw.js` 与 192/512/180 三种尺寸图标。手机**首次打开需要联网**，等页面完整加载一次（Service Worker 会把页面、脚本、样式与全部 42 张彩带图预缓存到本机），之后就能断网 / 飞行模式使用。

- **iPhone（Safari）**：打开 https://linlinfms-lgtm.github.io/iam-gloria-confetti/ → 底部「分享」→「添加到主屏幕」；之后从桌面的「彩带图鉴」图标打开即为全屏独立窗口。
- **安卓（Chrome / Edge 等）**：打开网址 → 右上角菜单 →「安装应用」或「添加到主屏幕」；之后从桌面图标直接打开。
- **离线验证**：装好后打开飞行模式，从桌面图标进入，应能看到全部彩带与自己的记录。
- **更新方式**：联网打开时会自动拉取最新页面；静态资源按 `sw.js` 里的 `CACHE_VERSION` 整体更新（每次发新版会同步修改该版本号）。
- ⚠️ **重要**：iPhone 主屏幕 PWA 与 Safari 的网站数据是分开存的；从 Safari 换成桌面图标（或换手机）前，请先在原入口「导出备份」为 JSON，再到新入口「导入备份」。卸载主屏幕图标也可能清掉其中的记录，**换机或重装前一定先导出**。

## 📁 目录结构

```text
.
├── index.html              # 主页面与液态玻璃交互弹窗
├── styles.css              # Liquid Glass 视觉体系、深浅色自适应与响应式布局
├── data.js                 # 42 款内置彩带数据与坐标配置
├── app.js                  # 核心状态管理、动效、双视图、海报渲染与原生保存/分享兼容
├── app.ico                 # 网站图标
├── manifest.webmanifest    # PWA 应用清单（名称、图标、standalone 模式）
├── sw.js                   # Service Worker 离线缓存（预缓存 52 项静态资源）
├── .nojekyll               # 跳过 GitHub Pages Jekyll 解析
├── .gitignore              # 排除个人备份 JSON、本地依赖与打包临时产物
├── assets/ribbons/         # 42 张高清彩带图鉴资源（PNG）
├── assets/pwa/             # PWA 图标（192 / 512 / apple-touch 180）
├── assets/icon-*.png 等    # Android 图标与启动图的源素材（1024² / 2732²）
├── capacitor.config.json   # Capacitor 配置（appId、appName、webDir=www）
├── package.json / lock     # Capacitor 依赖与脚本
├── scripts/                # www 同步、PWA 图标、Android 素材生成脚本
├── android/                # Capacitor 6 原生 Android 工程（已生成并提交）
└── .github/workflows/      # GitHub Actions：云端打包 APK
```

## 📱 安卓原生 APK 自动打包（GitHub Actions）

本仓库已内置 **Capacitor 6 + GitHub Actions** 云端自动打包配置（`.github/workflows/build-android.yml`），无需本机安装 Android Studio：

1. 每次推送到 `main` 分支，或在仓库顶部 **Actions → Build Android APK → Run workflow** 手动触发，GitHub 云端会在约 3～5 分钟内编译出离线安卓安装包；
2. 构建完成后进入该次运行记录底部 **Artifacts**，下载 **`I-AM-GLORIA-Confetti-APK`**（一个 zip），解压得到 `I-AM-GLORIA-Confetti.apk`，传到安卓手机点击即可安装（首次安装需在系统设置里允许「安装未知来源应用」）；
3. APK **纯离线**内置全部 42 张高清图与全部脚本，不联网也能用；「导出备份」「保存高清 PNG」「复制图鉴图片」在 APK 内会写入应用缓存并调起安卓系统分享面板，可保存到手机或发给微信 / 小红书等；
4. 数据存在 App 自己的 WebView 本地存储里。**升级或卸载前请先在 App 内「导出备份」为 JSON**。

> ⚠️ 当前产物是 Android 调试签名（debug）APK：可直接安装侧载使用。由于每次云端构建生成的调试签名不同，以后新版可能无法直接覆盖旧版；届时先导出 JSON 备份 → 卸载旧版 → 安装新版 → 导入备份即可。若需要像正式应用一样可持续覆盖升级，可后续改为固定发布签名（keystore 放 GitHub Secrets）。

### 本机重新生成（可选）

原生工程 `android/` 已提交，平时不需要重新生成。修改图标源素材后可运行：

```bash
npm install
npm run android:assets   # 重新生成图标/启动图并修正自适应图标背景层
npm run android:sync     # 重新同步 www/ 到 android/
```

发布新版本时，记得同时把 `sw.js` 里的 `CACHE_VERSION` 改成新值（例如当天日期），让 PWA 用户拿到最新缓存。

## 📌 声明

- 本项目仅供歌迷个人收藏整理、记录与非商业同好交流使用；彩带视觉元素版权归邓紫棋及《I AM GLORIA》巡演相关版权方所有。
