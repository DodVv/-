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
