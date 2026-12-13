# 「掌中乾坤」（bishe）项目交接文档（HANDOFF）

> 交接时间：2026-12-06  
> 新项目目录：`e:\AI\AI_Storage\01_Projects\跨Agent\bishe`（迁移自 `e:\AI\AI_Storage\01_Projects\跨Agent\BS`，已剔除废弃 V2）  
> 目标平台：高完成度 Web 前端预设计原型，后续迁移至鸿蒙 HarmonyOS NEXT（ArkTS / API 12+）。

---

## 1. 项目定位与当前版本

本项目为 **「掌中乾坤」**，仅保留**「绢本金石」速写单版本（V1）**（原 V2 素纸测绘版已按用户要求废弃并从本项目剔除）。

首页以**第一人称低头看自己伸出的双手**为绝对视觉与操作核心，双手占画面主体（掌高约 58–60%，前臂自然延伸至底边外）：

1. **左掌 · 奇门观象（小六壬 + 后天八卦）**
   - 手指关节点按传统小六壬掌诀直绘在手指上：**大安、留连、速喜、赤口、小吉、空亡**，配动态金色拇指掐指轨迹。
   - 掌心环布后天八卦方位篆/隶印记（乾、坎、艮、震、巽、离、坤、兑），掌纹清晰透出。
   - 支持实时干支时辰起局、报数起局、文字起局，工作台含迷你左手定位图与可点击九宫格详解。
2. **右掌 · 实事问策（毛泽东思想方法论）**
   - 五指直绘方法论题词：**持久战、群众路线、主要矛盾、调查研究、实践论**，配朱砂批注圈点与指根弧标 **「学会弹钢琴」**。
   - 掌心以正片叠底（multiply）融合行草 **「实事求是」** 与红星印记，不遮挡掌纹。
   - 内置 5 个当代典型困境预设与自定义输入，输出五步辩证破局方案、朱砂圈点金句与可勾选行动清单。
3. **核心交互闭环**
   - **悬停动效与批注**：鼠标移至双手任意文字/卦象上时，触发平滑弹性放大、朱砂高亮、掐指金线联动/红圈脉冲，并在 Canvas 内边界自适应位置浮现水墨批注胶囊；腕部标牌实时联动显示 `握拳入 · <热区名>`。
   - **5 帧真实攥拳动画**：轻点或长按蓄力触发 **5 帧解剖级真实握拳序列**（`open → curl1 → curl2 → curl3 → fist`，自动攥拳 `1050ms` + 攥紧停留 `280ms`；松手弹性回弹 `850ms`），全程前臂与亚麻卷袖像素级锁定不晃动。
   - **分区路由扩展点**：每个手上文字热区均携带 `zone.route`（如 `qimen:daan`、`strategy:maodun`），当前点击后自动预选对应工作台宫位/预设；后续可直接扩展为点击不同区域跳转独立功能页。
   - **松掌归位**：工作台点击 `↻ 松掌归位` 返回首页，拳头平滑舒展归位。

---

## 2. 硬性审美与技术红线（不可回退）

1. **视角与姿态（最核心）**：
   - 第一人称「低头看自己伸出的双手」，双臂连带自然前臂与卷起亚麻袖口从画面**底边**向上前伸；左手拇指在左、右手拇指在右，**双掌心朝上**。
   - 严禁切块孤掌，严禁从左右侧横伸。
2. **手部画风与掌纹**：
   - 年轻、修长、细腻的速写线稿风；**生命线、智慧线、感情线三大掌纹必须清晰可见**，叠加文字/印记不得糊住掌纹。
   - 攥拳动画必须保持真实解剖指节收拢，前臂与袖口位置 100% 锁定，**禁止退回平面压扁（scaleY squash）做法**。
3. **配色体系**：
   - 严禁暗黑/黑色背景，严禁西式风格。
   - 固定采用：月白宣纸 `#F3F2EC`、青金黛墨 `#1E435A`、泥金 `#B88A3E`、朱砂红 `#B7281F`、松烟墨 `#1E1D1A`。
4. **离线免构建运行（强约束）**：
   - **禁止使用 ES Modules（`type="module"`）**，坚持经典 `<script defer>` + `window.ZQK` 命名空间。
   - 风格书法字体（`ZQK MaShan` / `ZQK XiaoWei` / `ZQK ZhiMang` / `ZQK MaoCao`）已子集化内嵌为 base64（`js/v1/fontsV1.js`），确保 Windows 双击 `index.html`（`file://`）离线零 CORS 正常渲染。
5. **双视口兼容**：
   - 顶栏支持一键切换 `宽屏舆图` 与 `鸿蒙竖屏 390×844`；两种视口下双手、热区、腕部标牌与掌面文字均无重叠，副标题单行不折断。

---

## 3. 项目文件结构

| 文件路径 | 职责说明 |
| --- | --- |
| `index.html` | 单页主壳（V1 单版）：顶栏（宽屏/鸿蒙竖屏切换、音效开关、ArkTS 抽屉）、画布舞台、左右掌交互热区、双工作台容器 |
| `css/base.css` | 基础配色变量、排版、顶栏、鸿蒙 `390×844` 真机框与热区样式 |
| `css/v1-jinshi.css` | 绢本金石风格样式、卷轴装饰、书法标题与竖屏紧凑适配 |
| `css/workspace.css` | 「奇门观象」与「实事问策」双工作台内部布局、九宫格、批注卡片与抽屉样式 |
| `js/core/state.js` | 全局状态与事件总线（`window.ZQK.State`，含 `hoverZone` / `activeZone`） |
| `js/core/clenchController.js` | 双模手势控制：轻点自动 5 帧攥拳（`1050ms`）+ 长按蓄力、弹性回弹（`850ms`）、`clench:complete` 透传 `{ hand, zone }`、Web Audio 清音与震动 |
| `js/core/qimen.js` | 实时干支历法、小六壬三步起卦（时间/数字/文字）、时家奇门九宫排盘 |
| `js/core/maoEngine.js` | 5 套当代预设困境与关键词分析器，输出五步辩证策论与行动清单 |
| `js/v1/fontsV1.js` | 59 KB 离线子集化书法字体（base64 `@font-face` 注入） |
| `js/v1/handArtV1.js` | 5 帧手部序列渲染器（`?v=clench5`）、掌面书法/八卦/红星叠加、全热区 `hitTest`、弹性悬停动效、水墨批注胶囊 |
| `js/app.js` | 主控制器：渲染循环、指针命中同步、腕部标牌联动、`zone.route` 路由分发、双工作台 DOM 渲染与 ArkTS 抽屉 |
| `assets/v1-left-{open,curl1,curl2,curl3,fist}.png` | 左手 5 帧透明墨线速写序列（`840×1320`，前臂袖口 1:1 锁定） |
| `assets/v1-right-{open,curl1,curl2,curl3,fist}.png` | 右手 5 帧透明墨线速写序列（`840×1320`，前臂袖口 1:1 锁定） |
| `docs/ARKTS_MAPPING.md` | 鸿蒙 HarmonyOS NEXT（API 12+）ArkTS 架构、手势、5 帧序列与路由迁移映射文档 |
| `scripts/build_fonts.py` | 离线字体子集化生成脚本（修改手上新增汉字后需重跑以补充字形） |
| `scripts/build_clench_frames.py` | 5 帧手部关键帧腕部对齐与去底透明化合成脚本 |

---

## 4. 关键扩展入口：点击不同部位跳转独立功能页

当前热区定义集中在 `js/v1/handArtV1.js` 的 `hitZones`（每个节点含 `id`、`hand`、`label`、`sub`、`route`、`x`、`y`、`r`）：
- 左手 14 个热区：`left:daan` ~ `left:kongwang`（6 宫）+ `left:bagua:*`（8 卦）。
- 右手 7 个热区：`right:chijiu` / `right:qunzhong` / `right:maodun` / `right:diaocha` / `right:shijian` + `right:piano` + `right:shishi`。

在 `js/app.js` 的 `clench:complete` 回调中读取 `payload.zone.route`：
- 现阶段：按 `route` 前缀路由至 `qimen` 或 `strategy` 工作台，并自动聚焦对应宫位/困境预设。
- 后续拆分独立页面时：只需在 `js/app.js` 的路由分发表中按 `zone.route` 映射新的视图容器或子路由，无需改动 Canvas 渲染与握拳控制器。

---

## 5. 本地预览与校验

- **直接运行**：双击 `e:\AI\AI_Storage\01_Projects\跨Agent\bishe\index.html`。
- **本地静态服务**：
  ```powershell
  python -m http.server 4173 --directory "e:\AI\AI_Storage\01_Projects\跨Agent\bishe"
  ```
- **语法检查**：
  ```powershell
  Get-ChildItem "e:\AI\AI_Storage\01_Projects\跨Agent\bishe\js" -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
  ```

---

## 6. 跨 Agent 协作约定（新会话接手规范）

若后续功能拆分为多模块开发（如新增后端 API、AI 策论/排盘引擎深化、独立子页面、自动化测试或鸿蒙 ArkTS 工程）：
1. **Coordinator（Antigravity）**：负责需求拆解、架构、`CONTRACT.md` 接口与文件所有权锁定、前端视觉/交互开发、联调与端到端验收。
2. **Codex CLI（`codex exec`）**：负责后端 API、核心算法/引擎、数据持久化、测试与代码审查。
   - 默认模型与推理深度：`-m gpt-6.2-sol -c model_reasoning_effort="xhigh"`（严禁对 `gpt-6.2-astra` 开高推理深度）。
   - 严格绑定工作目录：`-C "e:\AI\AI_Storage\01_Projects\跨Agent\bishe" -s workspace-write`，禁止使用 `codex exec resume --last`。
3. **字体补充注意**：若后续在手部 Canvas 新增了不在当前子集中的汉字，需更新 `scripts/build_fonts.py` 字符表并重跑，重新生成 `js/v1/fontsV1.js`。

---

## 7. 建议下一阶段推进方向

1. **按 `zone.route` 拆分独立子页面**：为左手六宫/八卦与右手五论/「学会弹钢琴」/「实事求是」分别设计专属功能页与水墨转场。
2. **核心引擎深化（可交 Codex CLI）**：扩展 `qimen.js` 现代语境解卦与真太阳时校准；扩展 `maoEngine.js` 对接真实大模型流式辩证分析与可导出朱砂批注宣纸长图。
3. **鸿蒙 ArkTS 工程落地**：参照 `docs/ARKTS_MAPPING.md` 在 DevEco Studio 建立 HarmonyOS NEXT（API 12+）工程，复用 10 张 5 帧手部透明 PNG 与纯 TS 核心引擎。
