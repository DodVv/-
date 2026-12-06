# harmony-app — 每日一算 · HarmonyOS 命盘 Demo（M3 雏形）

一个能在 DevEco Studio 里直接打开运行的 ArkTS 工程：

- 出生信息录入（姓名 / 性别 / 公历年月日 / 时分 / 时辰不详 / 经度）
- 排盘 → 十二宫网格展示（星曜、亮度、四化、命宫高亮）
- 13 个主题的解读按钮（调后端，非流式）
- **内置一张示例盘，离线也能看**；联网时点「在线排盘」走真实接口

## 在 DevEco Studio 里跑起来

1. **打开工程**：DevEco Studio → `File` → `Open` → 选本目录（`E:\wengua\harmony-app`）
2. **等 Sync**：首次会执行 ohpm 依赖同步（本工程无三方依赖，很快）
3. **准备设备**：`Device Manager` 里启动一个模拟器，或用 USB 连接真机
4. **运行**：顶部选 `entry`，点 ▶ Run

> 首次同步如果提示 SDK 不匹配：本工程默认 `compatibleSdkVersion / targetSdkVersion = 5.0.0(12)`。
> 若你本机只装了更高版本（如 `6.0.0(20)`），把根目录 `build-profile.json5` 里这两处改成已安装版本即可
> （`File → Project Structure → SDK` 能看到本机版本）。

首屏不需要网络：默认加载内置示例盘（1990-06-15 14:30 男，东经 116.4°，由 server-chart 真实排盘生成）。

## 联调后端（server-chart）

1. 先在电脑上起后端：

   ```powershell
   cd ..\server-chart
   npm install     # 首次
   npm run dev     # http://127.0.0.1:8787
   ```

2. 页面顶部「服务地址」：
   - **模拟器**：`http://10.0.2.2:8787`（模拟器的宿主机回环地址，默认值）
   - **真机**：改成电脑的局域网 IP，如 `http://192.168.1.23:8787`，并让后端监听所有网卡：

     ```powershell
     $env:HOST='0.0.0.0'; npm run dev
     ```

3. 点「在线排盘」→ 十二宫刷新；点「生成解读」→ 下方出文本。

### 连不上时按顺序排查

| 现象 | 检查 |
|---|---|
| 排盘失败 / 请求超时 | 电脑上 `curl.exe http://127.0.0.1:8787/healthz` 是否通 |
| 模拟器连不上 | 地址必须是 `10.0.2.2`，不是 `127.0.0.1`（模拟器里的 127.0.0.1 是模拟器自己） |
| 真机连不上 | 手机和电脑同一 Wi-Fi；后端 `HOST=0.0.0.0`；Windows 防火墙放行 8787 |
| 提示 HTTP 非 200 | 看页面状态里的错误码，对照 `server-chart/docs/接口文档.md` 的错误码表 |
| 解读是「模拟解读」 | 后端还在 `LLM_MODE=mock`，见 `server-chart/docs/使用指南.md` 第 4 节 |

### 部署报错：`install sign info inconsistent`（code 9568332）

设备上已装的包和要装的包**签名不一致**时会出现。本项目最常见的成因：之前用 unsigned HAP 装过，后来接入了签名。

```powershell
$hdc uninstall com.example.meiriyisuan
$hdc install .\entry\build\default\outputs\default\entry-default-signed.hap
```

装好后可以核对设备侧签名，`fingerprint` 不为空才算真签进去了：

```powershell
$hdc shell bm dump -n com.example.meiriyisuan | Select-String 'appId|fingerprint'
```

同理，**换证书或换设备**（debug 签名绑定 UDID）之前，先卸载再装，别指望覆盖安装。

## 目录结构

```
harmony-app/
├── AppScope/
│   ├── app.json5                      # bundleName: com.example.meiriyisuan
│   └── resources/base/...             # 应用名、图标
├── entry/src/main/
│   ├── module.json5                   # 入口模块 + ohos.permission.INTERNET
│   ├── ets/
│   │   ├── entryability/EntryAbility.ets
│   │   ├── pages/Index.ets            # 唯一页面：录入 + 十二宫 + 解读
│   │   ├── components/PalaceCard.ets  # 单宫卡片
│   │   ├── model/ChartData.ets        # 与接口对齐的数据模型 + 地支/主题常量
│   │   ├── services/ChartApi.ets      # @kit.NetworkKit HTTP 客户端
│   │   └── data/SampleChart.ets       # 内置示例盘（自动生成，勿手改）
│   └── resources/base/                # 字符串 / 颜色 / 页面配置
├── build-profile.json5                # SDK 版本、模块
├── hvigorfile.ts / hvigor/
└── oh-package.json5
```

## 重新生成内置示例盘

示例盘由后端引擎真实排盘生成，不要手改：

```powershell
cd ..\server-chart
npm run gen:harmony-sample     # 覆盖 entry/src/main/ets/data/SampleChart.ets
npm run validate:harmony       # 无 DevEco 时的静态体检（配置/权限/页面/资源/import）
```

`validate:harmony` 会检查：json5/json 可解析、bundleName、INTERNET 权限、EntryAbility、页面路由、
`$string/$color/$media` 引用、`.ets` 相对 import、示例盘导出是否齐全。DevEco 不在手边时先跑它。

## 真机/模拟器运行验证（已跑通）

在 HarmonyOS 模拟器 **Pura 90（HarmonyOS 6.1.0(23) / API 23）** 上装包运行通过：

```powershell
# 1. 起后端（宿主机）
cd ..\server-chart; npm run dev          # http://127.0.0.1:8787

# 2. 装包 + 拉起（模拟器已在跑）
$hdc = 'D:\huawei\DevEco Studio\sdk\default\openharmony\toolchains\hdc.exe'
& $hdc install -r .\entry\build\default\outputs\default\entry-default-signed.hap
& $hdc shell aa start -b com.example.meiriyisuan -a EntryAbility
```

实测三件事全过：

| 动作 | 结果 |
|---|---|
| 首屏（不联网） | 内置示例盘正常渲染：十二宫、星曜亮度、四化标记、**命宫描金边** |
| 在线排盘 | 点「在线排盘」→ `排盘完成，记录已保存`；服务端 `GET /api/charts`（`x-user-id: harmony-demo`）查得到记录 |
| 生成解读 | 选主题 → 「生成解读」→ 文本渲染，状态显示 `新生成 · 主题 命格总览 · 模型 mock-model` |

| 首屏（离线示例盘） | 在线排盘 | 生成解读 |
|---|---|---|
| ![首屏](docs/screenshots/01-offline-sample.png) | ![在线排盘](docs/screenshots/02-online-chart.png) | ![解读](docs/screenshots/03-interpret.png) |

> 顺带修了首屏表单的一个真问题：日期/时间/经度输入框宽度不够、`InputType.Number` 又把小数点吃掉，
> 导致 `1990` 显示成 `199(`、`116.4` 显示成 `1164`。现在年月日、时分、经度分行排布，经度改用
> `InputType.NUMBER_DECIMAL`。

## 编译验证（本机已通过）

```powershell
cd ..\server-chart
npm run build:harmony     # 自动找 DevEco → 设 DEVECO_SDK_HOME → ohpm install → hvigorw assembleHap
```

实测：`BUILD SUCCESSFUL`，产物 `entry\build\default\outputs\default\entry-default-signed.hap`（约 157 KB，已签名）。

| 项 | 值 |
|---|---|
| DevEco Studio | 6.1.0.830 |
| hvigor | 6.23.5 |
| SDK | API 23（`sdk\default`） |
| 签名 | 已配置自动签名（debug）：`~\.ohos\config\default_harmony-app_*.p12/.cer/.p7b`，`hap-sign-tool verify-app` → `Verify success` |

> ⚠️ **debug 签名是设备绑定的**：`.p7b` 的 `debug-info.device-ids` 目前只登记了模拟器的 UDID。
> 换真机要先在 DevEco 里重新「自动生成签名」（会把当前连接的手机 UDID 加进白名单），否则装不进去。

> `build-profile.json5` 已与本机对齐：`compatibleSdkVersion/targetSdkVersion = 6.1.0(23)`（与 DevEco 6.1 新建工程一致）。
> 早先写的是 `5.0.0(12)`，headless 构建也能过（hvigor 用本地 `default` SDK 解析），但 IDE 里可能提示 SDK 未安装，故改掉。
> **仍未在真机安装运行**：真机需要签名（`signingConfigs` 为空），当前产物是 unsigned HAP。

## 这是 M3 的起点，不是完整 App

已完成：
- 出生录入、排盘接口联调、十二宫展示、主题解读、离线示例盘
- hvigor 编译通过（unsigned HAP 已产出，见上）

还没做（按开发计划 M3/M4 推进）：
- 登录注册、命盘历史、本命/大限/流年切换、格局列表、分享卡片
- 解读流式输出（P1）
- 错误态/空态/加载态的精细打磨，无障碍与深色模式
- 十二宫环形排布（当前是按地支顺序的自适应网格，先保证信息正确）

## 备注

- 真太阳时、闰月、晚子时等口径由后端统一处理，App 只传钟点与经度，见 `server-chart/docs/排盘口径说明.md`
- `palaces` 数组请按 `palace.branch` 定位（本 Demo 已按 branch 排序渲染）
