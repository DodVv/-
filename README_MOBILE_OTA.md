# 掌中乾坤 · 手机端安装与前端一键热更新说明

## 1. 手机端首版安装包获取（GitHub Releases）
推送版本标签（如 `v1.0.0`）后，GitHub Actions（`.github/workflows/mobile-release-ota.yml`）会自动编译并发布：
- **Android 安装包**：`zhangzhongqiankun-v1.0.0-android.apk`（安卓手机下载直接安装）
- **iOS 安装包**：`zhangzhongqiankun-v1.0.0-ios-unsigned.ipa`（iPhone 通过 **TrollStore 巨魔 / AltStore / Sideloadly / 自签工具** 安装）
- **前端热更新包**：`www-bundle.zip` 与 `ota/manifest.json`

## 2. 后续修改前端样式：手机端一键热更新（无需重装 APK / IPA）
1. 修改前端 HTML / CSS / JS / 素材并推送到 `main` 分支；
2. 打一个热更新标签并推送（例如 `git tag ota-1.0.1 && git push origin ota-1.0.1`），或在 GitHub Actions 手动点击 **Run workflow → `ota-only`**（约 30 秒完成）；
3. 打开手机上的「掌中乾坤」App → 点击顶栏 **「系统」** → 点击 **「检查并一键热更新」** → 自动拉取最新 `www-bundle.zip` 并秒级切换生效（支持一键「回滚首版」）。

## OTA 插件说明（重要）

真机热更新依赖 **`@capgo/capacitor-updater`**（Capgo OTA）。这里有一个容易踩的坑：原生插件被注入到 `Capacitor.Plugins` 之前，JS 侧必须通过 `Capacitor.registerPlugin('CapacitorUpdater')` 注册，否则在 `Capacitor.Plugins` 上取不到它。

本项目在 `js/core/otaUpdater.js` 的 `getCapacitorUpdater()` 中做了**两级回退**：

1. 先查 `Capacitor.Plugins.CapacitorUpdater`（原生壳已注入的插件代理）；
2. 取不到再调 `Capacitor.registerPlugin('CapacitorUpdater')` 显式注册（本项目是 IIFE 结构，不走 ESM import，所以需要这一步）。

若两级都拿不到，返回 `null`，后续 `applyHotUpdate()` 会走网页分支，提示「当前为浏览器预览模式」。

> ⚠️ **注意 `www/` 是构建产物**：`capacitor.config.json` 的 `webDir` 是 `www`，`npx cap sync` 拷进原生壳的就是它。`www/` 已被 `.gitignore` 忽略，由 `npm run build:web`（`scripts/build_web_dist.mjs`）从 `index.html`、`css/`、`js/`、`assets/` 重新生成。若本地 `www/` 还是旧版本，真机跑的就是旧逻辑，仍会在原生环境里提示「浏览器预览模式」。改完 `js/core/otaUpdater.js` 后请重新构建（`npm run build:web`，或直接用等价的 `npm run cap:sync`），不要手改 `www/`。

### 真机点「检查并一键热更新」却提示「当前为浏览器预览模式」

这句提示的**字面含义**是 `getCapacitorUpdater()` 返回了 `null`，通常意味着 `@capgo/capacitor-updater` 没被纳入原生构建、或跑的是没重新构建的旧 `www/` 产物，而不是真的在浏览器里跑。排查顺序：

1. 确认 `package.json` 的依赖里有 `@capgo/capacitor-updater`；
2. 检查 `android/app/capacitor.build.gradle` 中是否包含该插件依赖（本项目为 `implementation project(':capgo-capacitor-updater')`）——该文件由 `capacitor update` 生成，不应手改；
3. 确认执行过 `npx cap sync`（把 JS 侧插件与原生工程重新对齐），改完依赖后必须重新 `sync` 并重新打包 APK/IPA；
4. 确认 `www/js/core/otaUpdater.js` 是重新构建过的（`npm run build:web`），且包含 `registerPlugin` 回退那一支；
5. 顺带确认打进原生壳的前端产物是最新的：`npx cap sync` 会把 `www/` 拷进 `android/app/src/main/assets/public`（该目录同样被 gitignore，由 `cap sync` 生成，本地仓库里没有属正常）。

## 版本保存时机（热更新流程）

`currentVersion` 只在**原生侧动作成功之后**才写入 `localStorage`：

- **热更新**：`CapacitorUpdater.set(bundle)` 成功返回后才 `saveConfig({ currentVersion: 新版本 })`；
- **回滚**：`CapacitorUpdater.reset()` 成功返回后才把 `currentVersion` 写回内置版本（`BUILTIN_VERSION`）；
- 另外，App 启动时 `notifyAppReady()` 成功后会回读原生侧实际生效的 `bundle.version` 校正本地版本号（`builtin` 视作内置版本），防止本地记录与原生实际状态漂移。

这样设计的意义是：**激活失败不会把版本号「提前」占掉**。如果先写版本号再调 `set()`，一旦激活失败，本地记录已经显示「已是最新」，用户后续的检查会判定「无更新」，只能手动清缓存/重装；而现在写在成功之后，失败时版本号保持不变，直接重试即可。

> 上面描述的是 `js/core/otaUpdater.js`（源文件）的现行实现，请以它为准。若 `www/` 未重新构建，旧产物里可能还是「先 `saveConfig` 后 `await updater.set()`」的老顺序——那正是本节要规避的问题，参见上文「注意 `www/` 是构建产物」。

> 打开 App 时还会立即回报 `notifyAppReady()`，避免原生壳判定前端启动异常而自动回滚到内置版本。
