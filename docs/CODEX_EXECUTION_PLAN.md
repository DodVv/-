# 「算了（原掌中乾坤）」Codex (GPT-6.3 Astra) 剩余全量执行计划与根因交接书

> **项目目录**：`E:\AI\AI_Storage\01_Projects\跨Agent\bishe`
> **指定模型**：`gpt-6.3-astra`（本机 `codex-cli 0.173.0` 已实测 `-m gpt-6.3-astra -c 'model_reasoning_effort="high"'` 远端接口可用并返回 `OK`，仅本地 CLI 提示 metadata fallback 警告，切勿静默换模型）
> **当前本地联调服务（已后台运行，切勿杀 `8787`）**：
> - `server-chart`：`http://127.0.0.1:8789`（SQLite + DeepSeek + `glm-4v-flash` 视觉模型均在线 `ready: true`）
> - `server-divine`：`http://127.0.0.1:8788`
> - `serve_web.mjs`：`http://127.0.0.1:8080`（**注意**：8080 端口服务的是 `www/` 目录，每次修改前端源码后必须运行 `npm run build:web` 同步至 `www/`！）

---

## 一、已完成的前置工作与修改前基线（Codex 直接复用，无需重采）

### 1. 修改前截图与性能基线已完整落盘
目录：`C:\Users\Administrator\.gemini\antigravity\brain\9fdbaf8e-25c3-47bc-8f85-05820cb2c521\baseline_before\`
- `01_home_desktop_1440x900_before.png`（桌面首页 1440×900）
- `02_hand_still_c0_1440x900_before.png` / `02_hand_mid_c50_1440x900_before.png` / `02_hand_end_c100_1440x900_before.png`（同窗口 `1440×900, DPR=2` 静止帧 `c=0`、动作中帧 `c=0.5`、结束帧 `c=1.0` 线宽基线）
- `03_ziwei_input_1440x900_before.png` / `04_ziwei_overview_1440x900_before.png` / `05_ziwei_palaces_1440x900_before.png` / `06_ziwei_interpret_1440x900_before.png`（紫微经折修改前各页）
- `07_xiaoliuren_1440x900_before.png`（移除前掌上小六壬）
- `08_face_1440x900_before.png` / `09_face_1366x768_before.png`（修改前观面相法）
- `10_home_1366x768_before.png`（桌面首页 1366×768）
- `11_home_mobile_390x844_before.png`（手机竖屏 390×844）
- `12_immersive_home_390x844_before.png` / `13_immersive_ziwei_390x844_before.png` / `14_immersive_face_390x844_before.png`（修改前沉浸横屏）
- `perf_baseline_before.json`（修改前 `1440×900, DPR=2` 实测帧耗时基线）：
  - **空白点击 (`blankClick`)**：`avgMs: 7.34`, `p95Ms: 12.1`, **`maxMs: 133.4`**（偶发单帧 133ms 卡顿已复现）
  - **双手动作 (`handAction`)**：`avgMs: 126.11`, **`maxMs: 1296.9`**, `over33: 9`（严重掉帧已复现）
  - **罗盘切换 (`compassSwitch`)**：`avgMs: 10.57`, `p95Ms: 24.3`, **`maxMs: 133.3`**, `over33: 3`

### 2. 已定位的全部核心根因（直接按此根因修，不走弯路）
1. **桌面双手动作帧突然加粗 + 掉帧根因**：
   - **素材层**：`v1-left-open.png` 原始线宽 `p75 = 2.8px`（`1260×1980`），而 `clench51` 序列原始线宽 `4.39~6.0px`，旧版 `scripts/build_hd_hands.py` 的 `sharpen(still=False)` 用 `2.35*(ink-fine)+0.80*(fine-broad)` 将半透明边缘膨胀到了 **`6.39~8.0px`（加粗 2.3~2.8 倍）**，且 `select_frames()` 存在 `[34,34, 35,35, 39,39]` 重复帧冻结。**（注：`scripts/build_hd_hands.py` 已完成 DP 25 帧严格单调去重与距离场中心脊线等线宽校准，产物已写入 `assets/hd_hands/`）**。
   - **渲染叠层与采样层（待 Codex 修改 `js/v1/handArtV1.js` 与 `js/core/clenchController.js`）**：
     - `composeDualChannelHand`（`handArtV1.js:1962-1966`）对 `inkTintBuf` 叠绘了两次（`0.98` + `0.16`），二次放大半透明边；应改为单次锐利绘制，且统一静止帧与序列帧采样基准。
     - `drawArm`（`handArtV1.js:2994`）对整手施加了 `liftScale = 1 + Math.sin(c * Math.PI) * 0.02` 整手缩放，应移除 `liftScale`（固定为 `1`），完全靠 25 帧骨骼姿态过渡。
     - `drawHandGraphic`（`handArtV1.js:2067-2082`）在 `c > 0.001` 时**每帧实时在主线程重跑 `1260×1980` `composeDualChannelHand`**（无帧缓存），且 `clenchController.js:233` 在展掌 `to >= 0.28` 时立即挂载 `ziwei-v2.html` iframe 同步创建 6 张 `2560×2560` WebGL CanvasTexture，直接阻塞主线程 `1296ms`。应为 25 帧建立按 `mode:hand:idx` 的分帧空闲预合成缓存，并将重型子页 iframe 初始化错开到展掌完成或异步分帧纹理构建。
     - `clenchController.js:69,161` 使用 `isLocked()` 硬锁拒绝打断，`palmPulse` 直接 `st.clench[hand] = 0` 硬跳；应改为基于当前实时 `st.clench[hand]` 连续速度/进度可逆状态机，支持左/右手任意时刻打断、反向归掌与快速连击。
2. **首页空白点击与罗盘切换偶发 133ms 卡顿根因**：
   - `drawCenterAstrolabe`（`handArtV1.js:2694`）在 `rightWeight > 0.04` 首次出现或昼夜切换首帧同步调用 `buildCompassSprites`（一次性生成 4 张 `3x DPR` 带 `shadowBlur` 的离屏大画布，耗时 `110~135ms`）；应在首页空闲期分片预热 `day/night × left/right` 离屏盘片。
   - `drawTapRipples`（`handArtV1.js:627-690`）在 `2.5x DPR` 全屏画布上开启 `ctx.shadowBlur` 绘制 `setLineDash` 虚线大圆与多段路径，触发 2D Canvas 软件高斯模糊尖峰；应改用预烘焙径向微光/双线描边替代实时虚线 `shadowBlur`。

---

## 二、六个模块的逐项改造清单（严守不改启动动画、不重做无关页、不做伪 3D/发光粒子堆砌）

### 模块 1：首页（`index.html`, `css/v1-jinshi.css`, `js/v1/handArtV1.js`, `js/app.js`, `js/core/state.js`）
1. **梳理生硬线条、边框与连接线**：
   - 弱化顶栏 `.segmented-group` / `.ctrl-btn--outline` 过硬的胶囊边框与厚阴影，改为古籍栏线/轻墨细边；
   - 清理左掌指节 `drawLeftSkinInk` 中原小六壬遗留的 `1.4px` 粗虚线六边形（`handArtV1.js:2335-2386`）与 `初/中/终` 圆章，改为极细骨节引丝与克制星点；
   - 调整 `.v1-side-plaque` 左右生硬 `1.5px` 竖粗条与 `.charge-badge` 厚重黑底胶囊，改为宣纸题签细界栏与留白呼吸。
2. **缩小沉浸模式按钮视觉体积**：
   - 将手机竖屏底部巨大的 `#btnMobileLandscape`（及桌面端新增的同源沉浸开关 `#btnImmersiveToggle`）缩小为退居次要位置的素雅细线小题签，但通过透明内边距/伪元素保持 `≥40×40px` 点击热区与完整 `Tab` / `:focus-visible` 键盘可达性。
3. **「术数」「问策」同源有区分的题签设计**：
   - 不用外发光或换花哨字体敷衍；在同一宋楷古籍体系下区分识别度：
     - **「术数」**：配阴刻细方印 `「象」`、疏朗字距（`0.24em`）、细双栏界线、黛青/泥金墨韵；
     - **「问策」**：配阳刻朱砂长圆印 `「策」`、略沉字重（`600`）与紧凑字距（`0.16em`）、单朱砂界栏。
   - 桌面端与移动端题签皆可手动点击切换罗盘预览焦点（双击或点「入局」动作才进子页，轮播与单击预览题签绝不自动跳页）。
4. **默认「术数」+ 空闲轮流预览 + 连续可逆盘面过渡**：
   - 首次进入默认 `previewDomain = 'shushu'`（`domainMorph = 0`）；首页空闲（如 `5.5s` 无操作）在 `shushu (0) ↔ wence (1)` 间轮流切换罗盘预览。
   - **严格守卫**：手动切换优先；当存在键盘焦点（表单/按钮聚焦）、指针悬停/按下操作中、`State.data.view !== 'portal'`、`document.hidden === true`、或 `matchMedia('(prefers-reduced-motion: reduce)').matches` 时，立即暂停自动轮播。
   - **连续可逆与盘面结构细节**：由单一连续量 `domainMorph ∈ [0, 1]` 驱动，任意进度反向切换直接从当前 `domainMorph` 反向插值（不黑帧、不跳回起点）；双盘同圆心同外径严丝合缝衔接，过渡中实现 **① 四层盘环轻微错速咬合、② 24 主刻度按方位角依次明度应答、③ 落定瞬间对应「象/策」印记轻扣落定**。
5. **修复空白点击偶发卡顿**：
   - 保留空白处轻点产生极克制古籍星纹墨晕涟漪的既定交互语义（不触发全量离屏重绘或模式切换），移除实时 `shadowBlur + setLineDash` 组合并预热盘片缓存，将空白点击 `maxMs` 压至 `<20ms`。

### 模块 2：紫微经折（`ziwei-v2.html`, `css/ziwei-v2.css`, `js/ziwei-v2.js`, `js/core/ziweiV2Astrolabe.js`）
1. **右上角罗盘完全固定为视觉锚点**：
   - `#zw2Canvas` 设 `pointer-events: none; cursor: default`，移除顶栏 `#zw2ExplodeRange`（张角滑杆）；
   - 在 `ziweiV2Astrolabe.js` 中移除 `onPointerDown/Move/Up`、raycaster 拾取、`userTiltX/Y` 拖拽掀开与激活环缩放跳动，锁定在一个舒展好看的右上偏隅角度（辅以右上渐隐宣纸遮罩确保绝不遮挡正文与导航），并把 6 张贴图改为首次按需/分帧生成避免阻塞。
2. **确认实际路由并重做三个子页构图（共用经折外壳，绝不套同一表单卡片模板）**：
   - 对接主站 `app.js` 传入的 `route.focus`（`setup`/`history`、`chart`、`interpret`）与 `route.topic`，在经折顶栏提供清晰的**三折导航**：
     - **子页一 `壹 · 定盘起局`**：无框古籍星历定辰台（左侧生辰六项刻度与表单录入 + 右侧/下卷真实后端 `GET /api/charts` 历史命盘调阅与 `DELETE /api/charts/:id` 删除）。
     - **子页二 `贰 · 十二宫盘`**：**传统四边十二宫方盘图谱（4×4 外周十二宫环绕中宫天纪）+ 右侧本宫三方四正与格局考据栏**。点击任一宫高亮本宫、对宫与三合宫细线连接。
     - **子页三 `叁 · 朱笔论命`**：**左侧竖列十三专题目录签 + 流年/追问控制栏，右侧宽幅古籍眉批长卷**（含 `basis` 依据提要、`/api/chart/prompt` 完整命盘依据折叠对照、重新推演 `refresh`、全屏慢读、以及 `postMessage` 直通右掌「实事问策」）。
3. **严格对齐真实后端 `server-chart`（严禁填假数据或吞报错）**：
   - **`POST /api/chart` 请求参数核对**：
     - 必填：`gender` (`'male'|'female'`), `year` (`1900..2100` 整数), `month` (`1..12` 整数), `day` (`1..31` 整数)；当 `unknownTime !== true` 时 `clockHour` (`0..23`) 与 `clockMinute` (`0..59`) 必填。
     - 可选：`name` (`<=40`), `unknownTime` (`boolean`), `longitude` (`-180..180`), `city` (`<=40`), `province` (`<=40`), `leapMonth` (`'split'|'next-month'|'prev-month'|'origin-month'`, 默认 `'split'`), `save` (`boolean`)。
     - **修正前端错误**：删除后端 Schema 不存在的假输入项 `北纬 °N (latitude)`；新增 `leapMonth`（闰月口径）与 `province` 联动；**严禁在 `.catch` 中静默吞掉 HTTP 400 错误回退假 `buildMockChart()`**——当输入非法日期（如 `2月31日` 触发 `400 ENGINE_REJECTED`）或非法经度/年份时，原样清晰展示后端返回的 `error.code` 与 `error.message` 错误状态条！（仅在用户主动处于全局离线 Mock 模式且网络未启动后端时才明确标注离线演示）。
   - **返回字段零遗漏核对（此前 `ziwei-v2.js` 漏显示的字段必须全部补齐）**：
     - **重大修复**：后端星曜 `star.type` 含 `'major' | 'lucky' | 'sha' | 'minor'` 四类（旧代码漏过滤了 `'lucky'`，导致文昌、天魁、天钺、左辅、右弼、禄存等吉星全部丢失！必须完整分组展示主星、吉辅、杂曜、煞曜及 `brightnessRaw` 庙旺平陷与 `siHua`）；
     - `meta`：`trueSolarUsed`、`longitude`、`longitudeCorrectionMinutes`、`equationOfTimeMinutes`、`totalCorrectionMinutes`、`branch`（排盘时支）、`dayOffset`（真太阳时跨日/晚子时换日偏移）、`leapMonth`、**`warnings[]`**（如时辰不详按子时排盘提示、跨日调整提示）；
     - `birthInfo`（校正后排盘真太阳时生辰）、`chart.ziweiPos`（紫微星落宫）、`chart.lunarInfo`（农历年月日、闰月、`fourPillars`）、`chart.daXians`（完整十二大限岁数轴）；
     - `analysis.mingSummary`（命宫主星、`nature` 星性、`keywords` 关键词）、`analysis.currentDaXian`（当前大限起止岁数与宫位）、`analysis.siHua`、`analysis.patterns`（完整展示 `name`、`level` 吉/平/凶、`palaces`、`conditions.required/bonus/breaking` 与 `source` 古籍出处）；
     - `/api/chart/interpret`：补齐 `targetYear`（流年年份 `1900..2100`）、`refresh`（重批）、返回字段 `basis`（结构化依据）、`model`、`cached`、`createdAt`。

### 模块 3：移除「掌上小六壬」（`index.html`, `js/app.js`, `js/v1/handArtV1.js`, `css/workspace.css`）
1. **入口与导航清理**：
   - `index.html`：移除 `#leftWsNav` 中 `[data-left-tab="xiaoliuren"]` 按钮，将观面相法序号更新为 `03`（`aria-label="左掌三器切换"`）；更新首页左侧题签文案（`紫微 · 六爻 · 观面`）与 `#btnCompassLeft` `aria-label`。
   - `js/v1/handArtV1.js`：将左掌无名指根 `left:qiajue`（`掐诀 / 小六壬`）替换为 `left:face`（`观面` → `{ view: 'qimen', tab: 'face' }`），同时修正无名指尖 `left:tarot` 路由为 `{ view: 'tarot' }`。
2. **旧地址与旧路由安全兜底**：
   - 在 `js/app.js` 路由分发与启动 URL 解析（支持 `?tab=xiaoliuren`、`#xiaoliuren`、`#/xiaoliuren` 及历史对象 `{ tab: 'xiaoliuren' }`）中加入归一化重定向：自动落入 `view: 'qimen', tab: 'ziwei'` 并通过 `history.replaceState` 清理旧参数，杜绝死链、空白页或无响应按钮。
3. **只删独占代码，不动共享模块**：
   - 删除 `js/app.js` 中小六壬独占的 `xlrToneColor`、`xlrPalmCache`、`ensureXlrPalmAssets`、`buildXlrPalmSprite`、`buildXlrHdPalmHtml` 及 `renderQimenWorkspace` 末尾的小六壬 DOM 渲染分支，清理 `css/workspace.css` 中 `.qm-xlr-folio` / `.xlr-*` 独占样式；
   - **保留** `js/core/qimen.js`（其中的干支历法 `getShichenInfo` 等仍被首页 `#v1GanzhiClock` 时辰钟共享调用）与用户本地 `localStorage` 历史数据不动。

### 模块 4：观面相法完整前端页（`js/core/facePanel.js`, 新增或归入 `css/workspace.css`）
1. **严格基于真实后端能力设计（不造假识别、不放无效按钮）**：
   - 真实接口：`GET /api/face/status`（当前在线 `mode: 'openai', model: 'glm-4v-flash', maxImageBytes: 4MB`）与 `POST /api/face/analyze`（入参：`imageBase64`, `mimeType`, `captureMethod: 'upload'|'camera'`, `question?: <=200`, `genderHint?: 'male'|'female'|'unspecified'`；出参：`isValidFace`, `qualityNote`, `overallImpression`, `threeStops.{upper,middle,lower}`, `fiveOfficers[5]` 耳/眉/眼/鼻/口, `highlights[]`, `suggestions[]`, `fallback`, `fallbackReason`, `imageMeta`, `safety.{imageStored,disclaimer,warnings}`）。
2. **「人物线描图谱＋朱砂批注」版式构图**：
   - **视觉中心**：手绘古籍工笔正面人物面部线描 SVG 图谱（精准标注上停·天庭、中停·眉眼鼻颧、下停·人中口颔三道横界线，以及耳·采听官、眉·保寿官、眼·监察官、鼻·审辨官、口·出纳官 8 个可交互部位锚点）。
   - **交互与排布**：
     - 桌面宽屏（`1440×900` / `1366×768`）采用「左/中：人物线描图谱与朱砂引线批注 + 紧凑双入口采图台（上传正面照 / 实时摄像头取景抓拍定帧、重拍、清除、称谓与关注点输入、开始相面按钮）；右：紧贴当前选中部位的古籍批注详卷（整体神气、三停分论、五官分察、核心要点、调适建议、画质/重拍警告、免责声明）」图文并列构图；
     - 点击图谱上的三停或五官任意部位（或右侧对应条目），细线与朱砂圆印实时高亮该部位并联动批注聚焦；未上传分析前，图谱展示传统三停五官部位方位导览（明确标注“待采图起相”，绝不伪造个人结论）；
     - 窄屏（`390px`）与紧凑视口自动转为纵向连续书卷阅读，保留「结合面相带入右掌问策 →」、全屏慢读及顶栏「归掌」完整返回链路。

### 模块 5 & 模块 6：桌面双手流畅度闭环 + 全站沉浸模式逐页恢复（`css/base.css`, `css/v1-jinshi.css`, `css/workspace.css`, `js/app.js`）
1. **桌面沉浸模式与移动端沉浸横屏统一治理**：
   - 新增桌面端可用的轻量沉浸模式状态 `body.is-immersive`（顶栏自动退隐非必要外框，右上角保留轻巧「退出沉浸」按钮，支持 `Esc` 键优先退出阅读器、其次或按钮退出沉浸/归掌，互不冲突）；
   - 切换沉浸模式前后记录并恢复当前活动滚动容器（`.workspace-scroll` / `.zw2-page-scroll`）的 `scrollTop`，切换时零构图跳动；
   - 逐页核查 **首页、紫微经折三子页、纸上六爻、观面相法、实事问策三卷、日月塔罗** 在 `1440×900`、`1366×768` 及手机 `390×844`（含竖屏与横屏沉浸）下的表现：
     - 消除 `overflow: hidden` 死锁与嵌套双滚动条；空间不足（如 `1366×768` 或手机横屏 `844×390`）时让主工作区 `.workspace-scroll` / 子页正文自然纵向可滚，底部主操作按钮与底部切卷导航不被固定层遮挡、不裁切文字、不缩到小于可读字号。

---

## 三、交付与实测验收清单（Codex 执行完毕后逐项落盘产出）

1. **构建同步**：运行 `node --check` 校验全部修改过的 JS 文件，并执行 `npm run build:web` 更新 `www/`。
2. **后端真实请求核验记录**：
   - 用真实 HTTP 请求（`http://127.0.0.1:8080/api/chart`）实测至少 **1 组正常起局**（如 `2002-06-15 10:30 北京 116.4°E`）与 **1 组异常输入**（如 `2002-02-31` 或缺时辰且 `unknownTime: false`），确认页面准确渲染全部返回字段且异常输入明确显示后端错误状态而非静默回退假数据。
   - 实测 `?tab=xiaoliuren` / `#xiaoliuren` 旧地址访问能平滑回退至紫微经折，全站无死链。
3. **同条件前后对照截图、线宽对比与短录屏**：
   - 在 `1440×900 (DPR=2)`、`1366×768 (DPR=2)`、`390×844 (DPR=2)` 下截取修改后首页、紫微三子页、观面相法、沉浸模式截图，与 `baseline_before/` 同名场景一一对照；
   - 截取同窗口 `1440×900 (DPR=2)` 下双手静止帧（`c=0`）、动作中帧（`c=0.5`）、结束帧（`c=1.0`）核验同一区域线宽一致；
   - 录制 **2 段短录屏**（WebM/MP4/GIF）：① 首页「术数 ↔ 问策」罗盘空闲轮切与中途手动反向切换过渡；② 桌面左右手「静止 → 攥拳 → 展掌入局 → 归掌」及快速打断连击；
   - 复跑 `baseline_before/perf_baseline_before.json` 同口径 `requestAnimationFrame` 帧耗时脚本，输出空白点击、双手动作、罗盘切换的前后数值对比表，并如实注明未在物理手机真机上测试（仅桌面浏览器 + 390px 移动视口回归）。
4. **注意边界**：不覆盖无关未提交改动，**不擅自 `git push`、打 tag 或发版部署**，保留 `http://127.0.0.1:8080/` 本地可交互预览供用户亲自体验审阅。
