# DeepSeek 接入说明

> 2026-12-08 接入完成。**本文档不含任何密钥，可安全入库。**
> 真实密钥放在各服务的 `.env` 里，已被 `.gitignore` 排除。

---

## 一、当前状态

两个后端服务都已接入真实 DeepSeek：

| 服务 | 端口 | LLM 状态 | 模型 |
|---|---|---|---|
| `server-chart`（排盘） | 8787 | `deepseek`, ready | `deepseek-chat` |
| `server-divine`（六爻） | 8788 | `deepseek`, ready（共享配置） | `deepseek-chat` |

实测调用实际返回的模型标识是 **`deepseek-flash`**（DeepSeek 服务端的路由结果）。

---

## 二、配置文件

### 只需要一个 `.env`

`server-divine/src/config.ts` 里有共享逻辑，会自动读取 `../server-chart/.env` 中的模型配置：

```typescript
export function applyDefaultEnvFiles(targetEnv = process.env): void {
  const serviceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  // 1. 优先读取 server-divine 自身 .env
  loadDotEnv(resolve(serviceRoot, '.env'), targetEnv);
  // 2. 自动沿用排盘服务 server-chart/.env 的模型 API 与缓存配置
  loadDotEnv(resolve(serviceRoot, '../server-chart/.env'), targetEnv, SHARED_CHART_ENV_KEYS);
}
```

**所以只需在 `server-chart/.env` 配一次**，两个服务都能用。

### `.env` 内容（示例，密钥用占位符）

```bash
# server-chart/.env
LLM_MODE=deepseek
DEEPSEEK_API_KEY=sk-你的密钥
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
LLM_MAX_TOKENS=900
LLM_TIMEOUT_MS=60000
```

---

## 三、密钥不会泄露的四道防线

| # | 措施 | 验证方式 |
|---|---|---|
| 1 | **三层 `.gitignore` 都排除 `.env`** | `git check-ignore -v server-chart/.env` |
| 2 | **未被 git 跟踪** | `git ls-files \| grep -c '\.env$'` → 应为 0 |
| 3 | **`.env.example` 只有占位符** | 搜索 `sk-` 前缀 |
| 4 | **git 历史无泄漏** | `git log --all -S "sk-..." --oneline` → 空 |

**接入后已逐项验证，四项全部通过。**

### 如果以后要改配置

```bash
# 改完直接重启服务即可，不要 git add .env
nano server-chart/.env
```

### 如果误提交了

```bash
# 1. 立即去 DeepSeek 控制台吊销该 Key
# 2. 从 git 移除（保留本地文件）
git rm --cached server-chart/.env
# 3. 如果已推送，需要 rewrite history（用 git filter-repo 或 BFG）
```

**预防胜于补救**——Key 一旦进了公开仓库，必须立即吊销，因为爬虫几分钟内就会抓到。

---

## 四、启动方法

### 一键脚本

```bash
# 后端（排盘）
bash /d/QiuShi/_maintenance/run-be.sh

# 后端（六爻）
bash /d/QiuShi/_maintenance/run-divine.sh
```

> **注意**：启动脚本里**不要** `export LLM_MODE=mock`。
> `loadDotEnv` 只补充未设置的键，如果环境变量已存在，`.env` 里的值会被忽略。
> 我之前踩过这个坑，脚本已修正。

### 前端

```bash
cd web-app
npm run dev
```

### 验证接入成功

```bash
curl http://127.0.0.1:8787/healthz
# 应看到 "llm":"deepseek","llmReady":true
```

---

## 五、实测质量

### 排盘解读（career + 2026 流年 + 提问）

- 耗时 **9.0 秒**
- token：输入 1599 / 输出 514
- 准确引用了命盘实际数据：官禄宫天同化忌、财帛宫天机落陷、迁移宫太阳化禄、格局「昌曲同会」
- 大限引用正确：「35–44 岁（田宅 / 寅宫，参考虚岁 37 岁）」

### 六爻断卦

- 耗时 **6.5 秒**
- token：输入 693 / 输出 900
- 具体到爻位：「世爻五爻子孙丙子水，临玄武且旬空」「应爻二爻官鬼乙巳火，临勾陈」
- 伏神：「本卦缺兄弟，借本宫乾为天第五爻壬申金为伏神，伏在世爻之下」
- 规则骨架正确应用：「兄弟爻为用神」「申子半合水局」「父母戌土日破」

### 行动引导

- 耗时 **7.2 秒**
- `mode: llm`（未降级）
- 三栏：facts=3 / inferences=2 / unknowns=4

**质量对比 mock 版差异明显：** mock 版只会说「请补充更多信息」，真实版能给出「连续五个工作日记录最没劲的时刻，周末归到三类里」这种具体可执行的建议。

---

## 六、成本

按 deepseek-chat 定价（输入 2 元/百万 token，输出 8 元/百万 token）估算：

| 操作 | token | 成本 |
|---|---|---|
| 一次解读 | 输入 1599 + 输出 514 | ≈ **0.0073 元** |
| 一次断卦 | 输入 693 + 输出 900 | ≈ **0.0086 元** |
| 一次行动引导 | 约 2000 + 1000 | ≈ **0.012 元** |

**批量估算**：

| 次数 | 成本 |
|---|---|
| 100 次 | ≈ 0.73 元 |
| 500 次 | ≈ 3.66 元 |
| 1000 次 | ≈ 7.3 元 |

开发计划里写的「每月 ≤ 50 元」预算，够跑约 **6800 次**调用。答辩演示完全够用。

---

## 七、降级机制（断网保底）

已验证：把 `LLM_MODE` 改回 `mock` 后：

```
HTTP 200
mode: llm-degraded
主攻: 用一句话补充「最近发生的、具体的、带时间或次数的一件事」
```

**接口不会失败，仍返回完整结构。** 答辩现场断网时可以切 mock 演示。

触发降级的三种情况：
1. `LLM_MODE=mock`（显式配置）
2. 模型返回非 JSON（会自动重试 2 次）
3. 校验不通过（R1–R8 任一阻断项）

---

## 八、已知限制

| # | 限制 | 说明 |
|---|---|---|
| 1 | **非流式** | 一次性返回，前端要等 7–9 秒。流式在计划书里列为 P1 |
| 2 | **无日限额** | 当前没有单用户每日调用上限，靠缓存控制成本 |
| 3 | **缓存键隔离** | 解读按 `chartHash + topic + model + promptVersion` 缓存；行动引导**不缓存内容**（同盘不同问法应不同结论） |
| 4 | **模型名不一致** | 配置 `deepseek-chat`，实际返回 `deepseek-flash`，是服务端路由，不影响使用 |

---

## 九、给组员的提示

如果别人拉代码后也想用真实模型：

1. 复制 `server-chart/.env.example` 为 `.env`
2. 填自己的 `DEEPSEEK_API_KEY`
3. 重启服务

**不要互相传 Key**，各自申请。DeepSeek 新用户有免费额度。
