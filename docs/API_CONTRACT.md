# 「掌中乾坤」前后端接口契约（API_CONTRACT）

本前端为零构建静态 Web 工程（HTML / CSS / JS），默认运行于 **离线 Mock 模式**；点击右上角 **「后端接入」** 切换为 **真实后端（HTTP / SSE）** 并填入 `Base URL`（同源部署可留空）即可无缝联调。

---

## 1. 静态托管接入（替换旧前端）

直接将本目录作为静态根挂载到后端服务即可，无需 Node 打包：

- **FastAPI**：`app.mount("/", StaticFiles(directory="path/to/bishe", html=True), name="static")`（路由注册在 `/api/*` 之后）
- **Flask**：`Flask(__name__, static_folder="path/to/bishe", static_url_path="")`，根路由返回 `index.html`
- **Express**：`app.use(express.static("path/to/bishe"))`

若前后端分端口联调（如前端 `4173`、后端 `8000`），后端需开启 CORS：允许来源、允许 `Content-Type` / `Authorization` 头。

---

## 2. 通用约定

- **鉴权（可选）**：若前端填写 Token，所有请求自动携带 `Authorization: Bearer <token>`。
- **双格式兼容**：`POST` 接口同时支持普通 `application/json` 和流式 `text/event-stream`（SSE），前端按响应头 `Content-Type` 自动识别。
- **优雅降级**：若后端仅返回 AI 文本 `aiText` 而不返回完整排盘/结构化报告，前端会自动用本地引擎补齐结构化字段，页面不会报错或白屏。

---

## 3. 接口明细

### 3.1 健康探活

- **请求**：`GET /api/health`
- **成功响应**：HTTP `200`，任意文本或 JSON（如 `{"status":"ok"}`）。

---

### 3.2 左掌 · 奇门起卦与解盘

- **请求**：`POST /api/qimen/divinate`
```json
{
  "mode": "time",          // "time" | "numbers" | "text"
  "nums": [3, 6, 9],       // 仅 mode="numbers" 时非空
  "question": "本周签约可成否", // 仅 mode="text" 时非空
  "timestamp": "2026-12-07T10:00:00.000Z"
}
```

- **响应 A（JSON，`Content-Type: application/json`）**：
```json
{
  "aiText": "速喜落中指尖节，利沟通签约……",
  "xlrResult": { "...可选，缺省由前端本地引擎补齐..." },
  "panResult": { "...可选，缺省由前端本地引擎补齐..." }
}
```

- **响应 B（SSE 流式，`Content-Type: text/event-stream`）**：
```text
event: delta
data: {"delta": "速喜落中指尖节，"}

event: delta
data: {"delta": "利沟通签约……"}

event: done
data: [DONE]
```
*(若后端在流式前已算出结构化盘面，可先发一条 `event: meta` + `data: {"xlrResult": {...}, "panResult": {...}}`)*

---

### 3.3 右掌 · 实事问策与辩证推演

- **请求**：`POST /api/strategy/analyze`
```json
{
  "query": "部门长期加班但看不到晋升空间，不知去留",
  "presetId": "career"     // 可选，用户自定义提问时为 null
}
```

- **响应 A（JSON，`Content-Type: application/json`）**：
```json
{
  "aiText": "【辩证总批】核心主要矛盾在于……",
  "report": {
    "research": ["调研追问1", "调研追问2", "调研追问3"],
    "mainContradiction": "主要矛盾描述",
    "subNoise": "次要干扰描述",
    "unitedFront": {
      "allies": "可借之力……",
      "neutral": "中性变量……",
      "resistance": "核心阻力……"
    },
    "phases": ["阶段一……", "阶段二……", "阶段三……"],
    "quote": "原典引文",
    "source": "《矛盾论》"
  }
}
```
*(其中 `report` 及其子字段均为可选，未返回字段自动沿用前端本地兜底)*

- **响应 B（SSE 流式，`Content-Type: text/event-stream`）**：
  与 3.2 相同，`event: delta` 推送 `{"delta": "..."}`，结束发送 `data: [DONE]`；出错时发送 `event: error` + `data: {"message": "错误说明"}`。
