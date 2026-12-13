import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Clock,
  Code2,
  Coins,
  Database,
  History,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { divineApi } from '../api/client';
import type {
  CastMethod,
  DivineInterpretResponse,
  DivinePromptPreview,
  DivineSummary,
  LiuyaoChart,
  YaoThrowValue,
} from '../types/divine';

export type DivineGuidePayload = DivineInterpretResponse['guideSeed'] & { question: string };

interface DivinePanelProps {
  onSendToGuide: (payload: DivineGuidePayload) => void;
}

const FALLBACK_LABELS = {
  'upstream-error': '模型服务暂不可用',
  'invalid-json': '模型回复不是有效 JSON',
  'invalid-schema': '模型回复缺少约定字段',
  'chart-mismatch': '模型回复与装卦结果不一致',
  'invalid-commentary': '模型正文未通过校验',
};

const QUESTION_PRESETS = [
  '近期技术项目推进与协作节奏如何？',
  '下个月面试或工作方向选择有什么需要注意？',
  '这段学习/备考计划按当前方式推进是否合适？',
];

const YAO_POS_LABELS = ['初爻（最下）', '二爻', '三爻', '四爻', '五爻', '上爻（最上）'] as const;

const THROW_DESC: Record<YaoThrowValue, { name: string; yinYang: 0 | 1; moving: boolean; mark: string }> = {
  6: { name: '老阴（三背）', yinYang: 0, moving: true, mark: '× 动' },
  7: { name: '少阳（一背两字）', yinYang: 1, moving: false, mark: '静' },
  8: { name: '少阴（两背一字）', yinYang: 0, moving: false, mark: '静' },
  9: { name: '老阳（三字）', yinYang: 1, moving: true, mark: '○ 动' },
};

function currentLocalDateTimeInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function toShanghaiIso(localValue: string): string {
  const cleaned = localValue.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(cleaned)) {
    return `${cleaned}:00+08:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(cleaned)) {
    return `${cleaned}+08:00`;
  }
  return cleaned;
}

function YaoGraphic({
  yinYang,
  isMoving,
  rawValue,
}: {
  yinYang: 0 | 1;
  isMoving?: boolean;
  rawValue?: YaoThrowValue;
}) {
  return (
    <div className="yao-bar-wrap">
      {yinYang === 1 ? (
        <div className={`yao-bar yang ${isMoving ? 'moving' : ''}`} />
      ) : (
        <div className={`yao-bar yin ${isMoving ? 'moving' : ''}`}>
          <span />
          <span />
        </div>
      )}
      {isMoving && (
        <span className="yao-move-symbol" title={rawValue === 9 ? '老阳变阴' : '老阴变阳'}>
          {rawValue === 9 ? '○' : '×'}
        </span>
      )}
    </div>
  );
}

export function DivinePanel({ onSendToGuide }: DivinePanelProps) {
  const [question, setQuestion] = useState(QUESTION_PRESETS[0]);
  const [method, setMethod] = useState<CastMethod>('time');
  const [datetimeLocal, setDatetimeLocal] = useState<string>(() => currentLocalDateTimeInput());

  // 铜钱摇卦状态：自初爻到上爻最多 6 个值
  const [throws, setThrows] = useState<YaoThrowValue[]>([]);
  const [lastCoins, setLastCoins] = useState<Array<'字' | '背'>>(['字', '背', '字']);
  const [spinning, setSpinning] = useState(false);

  const [castLoading, setCastLoading] = useState(false);
  const [castError, setCastError] = useState<string | null>(null);
  const [divineId, setDivineId] = useState<string | null>(null);
  const [chart, setChart] = useState<LiuyaoChart | null>(null);

  const [history, setHistory] = useState<DivineSummary[]>([]);

  const [interpLoading, setInterpLoading] = useState(false);
  const [interpError, setInterpError] = useState<string | null>(null);
  const [interpRefresh, setInterpRefresh] = useState(false);
  const [interpret, setInterpret] = useState<DivineInterpretResponse | null>(null);

  const [promptOpen, setPromptOpen] = useState(false);
  const [promptData, setPromptData] = useState<DivinePromptPreview | null>(null);
  const tossAbortRef = useRef<AbortController | null>(null);
  const castAbortRef = useRef<AbortController | null>(null);
  const interpretAbortRef = useRef<AbortController | null>(null);
  const promptAbortRef = useRef<AbortController | null>(null);
  const historyRequestRef = useRef(0);

  const loadHistory = useCallback(async () => {
    const generation = ++historyRequestRef.current;
    try {
      const res = await divineApi.list(12, 0);
      if (generation === historyRequestRef.current) setHistory(res.items);
    } catch {
      // server-divine 未启动时静默处理
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    return () => {
      tossAbortRef.current?.abort();
      castAbortRef.current?.abort();
      interpretAbortRef.current?.abort();
      promptAbortRef.current?.abort();
      historyRequestRef.current += 1;
    };
  }, [loadHistory]);

  const handleTossOnce = () => {
    if (throws.length >= 6 || spinning) return;
    setSpinning(true);
    setCastError(null);
    window.setTimeout(() => {
      const faces: Array<'字' | '背'> = [0, 1, 2].map(() => (Math.random() < 0.5 ? '字' : '背'));
      const sum = faces.reduce<number>((acc, f) => acc + (f === '字' ? 2 : 3), 0) as YaoThrowValue;
      setLastCoins(faces);
      setThrows((prev) => (prev.length < 6 ? [...prev, sum] : prev));
      setSpinning(false);
    }, 240);
  };

  const handleTossAll = async () => {
    tossAbortRef.current?.abort();
    const controller = new AbortController();
    tossAbortRef.current = controller;
    setCastError(null);
    setSpinning(true);
    try {
      const res = await divineApi.tossCoins();
      if (controller.signal.aborted) return;
      const last = res.throws[5];
      setLastCoins(
        last === 6
          ? ['背', '背', '背']
          : last === 7
            ? ['背', '字', '字']
            : last === 8
              ? ['背', '背', '字']
              : ['字', '字', '字'],
      );
      setThrows(res.throws);
    } catch (err) {
      if (controller.signal.aborted) return;
      setCastError(
        err instanceof Error
          ? `${err.message}（提示：问卦服务默认运行在 8788 端口，请确认 server-divine 已启动）`
          : '模拟摇卦失败',
      );
    } finally {
      if (tossAbortRef.current === controller) {
        setSpinning(false);
        tossAbortRef.current = null;
      }
    }
  };

  const handleCastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) {
      setCastError('请填写要询问的具体事项');
      return;
    }
    if (method === 'coin' && throws.length !== 6) {
      setCastError('请先摇满 6 爻（或点击「一键摇满六爻」）再起卦排盘');
      return;
    }

    castAbortRef.current?.abort();
    interpretAbortRef.current?.abort();
    promptAbortRef.current?.abort();
    const controller = new AbortController();
    castAbortRef.current = controller;
    setCastLoading(true);
    setCastError(null);
    setInterpret(null);
    setPromptOpen(false);
    setPromptData(null);

    try {
      const res = await divineApi.cast({
        datetime: toShanghaiIso(datetimeLocal),
        question: question.trim(),
        method,
        ...(method === 'coin' ? { throws } : {}),
        save: true,
      });
      if (controller.signal.aborted) return;
      setDivineId(res.divineId);
      setChart(res.chart);
      void loadHistory();
    } catch (err) {
      if (controller.signal.aborted) return;
      setCastError(
        err instanceof Error
          ? `${err.message}（若提示无法连接，请检查 server-divine 是否在 8788 端口运行）`
          : '起卦失败',
      );
    } finally {
      if (castAbortRef.current === controller) {
        setCastLoading(false);
        castAbortRef.current = null;
      }
    }
  };

  const handleInterpret = async () => {
    if (!chart) return;
    interpretAbortRef.current?.abort();
    const controller = new AbortController();
    interpretAbortRef.current = controller;
    setInterpLoading(true);
    setInterpError(null);
    try {
      const res = await divineApi.interpret({
        ...(divineId ? { divineId } : { chart }),
        refresh: interpRefresh,
      });
      if (controller.signal.aborted) return;
      setInterpret(res);
    } catch (err) {
      if (controller.signal.aborted) return;
      setInterpError(err instanceof Error ? err.message : '断卦解读失败');
    } finally {
      if (interpretAbortRef.current === controller) {
        setInterpLoading(false);
        interpretAbortRef.current = null;
      }
    }
  };

  const handleTogglePrompt = async () => {
    if (!chart) return;
    if (promptOpen && promptData) {
      setPromptOpen(false);
      return;
    }
    promptAbortRef.current?.abort();
    const controller = new AbortController();
    promptAbortRef.current = controller;
    setInterpError(null);
    try {
      const res = await divineApi.previewPrompt(divineId ? { divineId } : { chart });
      if (controller.signal.aborted) return;
      setPromptData(res);
      setPromptOpen(true);
    } catch (err) {
      if (controller.signal.aborted) return;
      setInterpError(err instanceof Error ? err.message : '获取 Prompt 失败');
    } finally {
      if (promptAbortRef.current === controller) promptAbortRef.current = null;
    }
  };

  const handleLoadRecord = async (id: string) => {
    castAbortRef.current?.abort();
    interpretAbortRef.current?.abort();
    promptAbortRef.current?.abort();
    const controller = new AbortController();
    castAbortRef.current = controller;
    setCastLoading(true);
    setCastError(null);
    setInterpret(null);
    setPromptOpen(false);
    try {
      const rec = await divineApi.get(id);
      if (controller.signal.aborted) return;
      setDivineId(rec.id);
      setChart(rec.chart);
      setQuestion(rec.question);
      setMethod(rec.method);
      if (rec.method === 'coin') setThrows(rec.chart.throws);
    } catch (err) {
      if (controller.signal.aborted) return;
      setCastError(err instanceof Error ? err.message : '载入历史卦象失败');
    } finally {
      if (castAbortRef.current === controller) {
        setCastLoading(false);
        castAbortRef.current = null;
      }
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      await divineApi.remove(id);
      setHistory((prev) => prev.filter((x) => x.id !== id));
      if (divineId === id) {
        setDivineId(null);
      }
    } catch (err) {
      setCastError(err instanceof Error ? err.message : '删除失败');
    }
  };

  // 自上爻（6）至初爻（1）逆序展示
  const linesTopToBottom = chart ? [...chart.lines].reverse() : [];

  return (
    <div className="workspace-stack">
      <div className="divine-top-layout">
        {/* 左栏：起卦控制台 */}
        <section className="panel form-panel">
          <div className="panel-header">
            <div className="panel-title">
              <Coins size={18} />
              <h2>六爻纳甲起卦</h2>
            </div>
            <span className="panel-tag">《增删卜易》体系</span>
          </div>

          <div className="preset-row" aria-label="示例问事">
            {QUESTION_PRESETS.map((q) => (
              <button
                key={q}
                type="button"
                className="preset-btn"
                onClick={() => setQuestion(q)}
              >
                {q.slice(0, 11)}…
              </button>
            ))}
          </div>

          <form onSubmit={handleCastSubmit} className="birth-form">
            <label className="field">
              <span>所问事项（建议具体聚焦一件事，≤200 字）</span>
              <textarea
                rows={2}
                maxLength={200}
                placeholder="例如：近期技术项目推进节奏与重点注意事项？"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>

            <div className="field">
              <span>起卦方式</span>
              <div className="segmented">
                <button
                  type="button"
                  className={method === 'time' ? 'active' : ''}
                  onClick={() => setMethod('time')}
                >
                  时间起卦
                </button>
                <button
                  type="button"
                  className={method === 'coin' ? 'active' : ''}
                  onClick={() => setMethod('coin')}
                >
                  模拟手摇铜钱
                </button>
              </div>
            </div>

            <div className="field">
              <div className="label-between">
                <span>起卦时间（Asia/Shanghai 东八区）</span>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setDatetimeLocal(currentLocalDateTimeInput())}
                >
                  <Clock size={12} /> 同步此刻
                </button>
              </div>
              <input
                type="datetime-local"
                value={datetimeLocal}
                onChange={(e) => setDatetimeLocal(e.target.value)}
                required
              />
            </div>

            {method === 'coin' && (
              <div className="coin-box">
                <div className="coin-box-head">
                  <strong>三枚铜钱模拟摇卦（{throws.length} / 6 爻）</strong>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => setThrows([])}
                    disabled={throws.length === 0}
                  >
                    <RotateCcw size={12} /> 重摇
                  </button>
                </div>

                <div className={`coins-stage ${spinning ? 'spinning' : ''}`}>
                  {lastCoins.map((face, i) => (
                    <div key={i} className={`ancient-coin ${face === '背' ? 'back' : 'front'}`}>
                      <span className="coin-hole" />
                      <span className="coin-text">{face}</span>
                    </div>
                  ))}
                </div>

                <div className="coin-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={throws.length >= 6 || spinning}
                    onClick={handleTossOnce}
                  >
                    <Coins size={15} />
                    <span>
                      {throws.length < 6 ? `摇第 ${throws.length + 1} 爻` : '已摇满 6 爻'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={spinning}
                    onClick={() => void handleTossAll()}
                  >
                    一键摇满六爻
                  </button>
                </div>

                {/* 自上爻至初爻展示摇出预览 */}
                <div className="coin-slots">
                  {[5, 4, 3, 2, 1, 0].map((idx) => {
                    const val = throws[idx];
                    const info = val ? THROW_DESC[val] : null;
                    return (
                      <div key={idx} className={`coin-slot ${val ? 'filled' : ''}`}>
                        <span className="slot-pos">{YAO_POS_LABELS[idx]}</span>
                        {info ? (
                          <span className="slot-val">
                            <YaoGraphic yinYang={info.yinYang} isMoving={info.moving} rawValue={val} />
                            <small>{info.name}</small>
                          </span>
                        ) : (
                          <small className="slot-empty">待摇</small>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {castError && <div className="alert error">{castError}</div>}

            <button type="submit" className="btn-primary" disabled={castLoading}>
              <Sparkles size={16} />
              <span>{castLoading ? '正在装卦排盘...' : '起卦并装纳甲'}</span>
            </button>
          </form>

          {history.length > 0 && (
            <div className="divine-history-mini">
              <div className="meta-title">
                <History size={13} /> 最近问卦记录
              </div>
              <div className="mini-history-list">
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className={`mini-history-item ${item.id === divineId ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="mini-history-btn"
                      onClick={() => void handleLoadRecord(item.id)}
                    >
                      <strong>
                        {item.benGuaName}
                        {item.bianGuaName ? ` → ${item.bianGuaName}` : ''}
                      </strong>
                      <small>{item.question}</small>
                    </button>
                    <button
                      type="button"
                      className="icon-danger-btn"
                      title="删除"
                      onClick={() => void handleDeleteRecord(item.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 右栏：六爻排盘结果 */}
        {chart ? (
          <section className="panel divine-board-panel">
            <div className="panel-header">
              <div className="panel-title">
                <h2>
                  {chart.benGua.name}
                  {chart.bianGua ? ` → 变 ${chart.bianGua.name}` : '（六爻皆静）'}
                </h2>
              </div>
              <div className="board-legend">
                <span className="panel-tag">
                  {chart.benGua.palaceName}·{chart.benGua.palaceElement}·{chart.benGua.rank}
                </span>
                {chart.analysis.isSixHe && <span className="tag-good">六合卦</span>}
                {chart.analysis.isSixChong && <span className="tag-warn">六冲卦</span>}
                <span className="tag-trend">规则趋势：{chart.analysis.trendTag}</span>
              </div>
            </div>

            <div className="divine-cal-bar">
              <span>公历：{chart.calendar.solarText}</span>
              <span>农历：{chart.calendar.lunarText}</span>
              <span>
                四柱：{chart.calendar.fourPillars.year} {chart.calendar.fourPillars.month}{' '}
                {chart.calendar.fourPillars.day} {chart.calendar.fourPillars.hour}
              </span>
              <span className="xunkong-pill">日旬空：{chart.calendar.xunKong.join('')}</span>
              <span className="yongshen-pill">
                参考用神：{chart.analysis.recommendedYongShen.join('、')}
              </span>
            </div>

            {/* 自上爻至初爻排盘表 */}
            <div className="liuyao-table" role="region" aria-label="六爻装卦结果">
              <div className="liuyao-row liuyao-head">
                <span>六神</span>
                <span>伏神</span>
                <span>世应</span>
                <span>本卦（自上而下）</span>
                <span>六亲干支</span>
                <span>月日状态</span>
                <span>变爻与化变</span>
              </div>

              {linesTopToBottom.map((line) => (
                <div
                  key={line.position}
                  className={`liuyao-row ${line.isMoving ? 'is-moving' : ''} ${line.isShi ? 'is-shi' : ''}`}
                >
                  <span className="col-liushen">{line.liuShen}</span>

                  <span className="col-fushen">
                    {line.fuShen ? (
                      <span className="fushen-badge" title={`借自${line.fuShen.fromHexagram}`}>
                        伏 {line.fuShen.liuQin}
                        {line.fuShen.stem}
                        {line.fuShen.branch}
                      </span>
                    ) : (
                      '—'
                    )}
                  </span>

                  <span className="col-shiying">
                    {line.isShi && <span className="p-badge ming">世</span>}
                    {line.isYing && <span className="p-badge shen">应</span>}
                    {!line.isShi && !line.isYing && '·'}
                  </span>

                  <div className="col-yao">
                    <span className="yao-label">{line.label}</span>
                    <YaoGraphic
                      yinYang={line.yinYang}
                      isMoving={line.isMoving}
                      rawValue={line.rawValue}
                    />
                  </div>

                  <span className="col-liuqin">
                    <strong>{line.liuQin}</strong>
                    <span>
                      {line.ganZhi}
                      <small>({line.element})</small>
                    </span>
                  </span>

                  <div className="col-statuses">
                    {line.statuses.length > 0 ? (
                      line.statuses.map((st) => (
                        <span
                          key={st}
                          className={`st-chip ${
                            st === '旬空' || st === '月破' || st === '日破'
                              ? 'bad'
                              : st === '暗动' || st === '临月建' || st === '临日建'
                                ? 'good'
                                : ''
                          }`}
                        >
                          {st}
                        </span>
                      ))
                    ) : (
                      <span className="st-none">平</span>
                    )}
                  </div>

                  <div className="col-changed">
                    {line.changed ? (
                      <div className="changed-cell">
                        <YaoGraphic yinYang={line.changed.yinYang} />
                        <span>
                          {line.changed.liuQin}
                          {line.changed.ganZhi}
                        </span>
                        <span className="rel-tag">{line.changed.relationToOriginal}</span>
                      </div>
                    ) : (
                      <span className="st-none">—</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="rule-highlights-box">
              <div className="sub-label">确定性规则骨架（作为大模型断卦硬约束）</div>
              <ul>
                {chart.analysis.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          </section>
        ) : (
          <section className="panel board-placeholder">
            <h2>等待起卦排盘</h2>
            <p>
              在左侧输入所问事项并选择「<strong>时间起卦</strong>」或「<strong>模拟手摇铜钱</strong>」，点击「起卦并装纳甲」即可排出六爻本卦与变卦。
            </p>
            <p>
              提示：问卦服务 <code>server-divine</code> 默认运行于 <code>127.0.0.1:8788</code>（在{' '}
              <code>e:\wengua\server-divine</code> 运行 <code>npm run dev</code>）。
            </p>
          </section>
        )}
      </div>

      {/* 下方：大模型断卦解读与行动引导联动 */}
      {chart && (
        <section className="panel interpret-panel">
          <div className="panel-header">
            <div className="panel-title">
              <Brain size={18} />
              <h2>大模型文化断卦解读（受六爻规则骨架约束）</h2>
            </div>
            <span className="panel-tag">防编造 · 支持衔接行动引导</span>
          </div>

          <div className="interpret-actions">
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={interpRefresh}
                onChange={(e) => setInterpRefresh(e.target.checked)}
              />
              <span>绕过缓存重新生成</span>
            </label>

            <div className="btn-group">
              <button type="button" className="btn-ghost" onClick={() => void handleTogglePrompt()}>
                <Code2 size={15} />
                <span>{promptOpen ? '收起依据 Prompt' : '核对发送 Prompt'}</span>
              </button>

              <button
                type="button"
                className="btn-primary"
                disabled={interpLoading}
                onClick={() => void handleInterpret()}
              >
                {interpLoading ? <RefreshCw size={15} className="spin" /> : <Send size={15} />}
                <span>{interpLoading ? '断卦解读中...' : '生成文化断卦解读'}</span>
              </button>
            </div>
          </div>

          {interpError && <div className="alert error">{interpError}</div>}

          {promptOpen && promptData && (
            <div className="prompt-preview-box">
              <div className="prompt-preview-head">
                <strong>实际发往模型的六爻约束 Prompt</strong>
                <span>确保模型只基于确定性卦象表达，不编造爻位与干支</span>
              </div>
              <details open>
                <summary>System Prompt</summary>
                <pre>{promptData.system}</pre>
              </details>
              <details>
                <summary>User Prompt（完整装卦与规则骨架）</summary>
                <pre>{promptData.user}</pre>
              </details>
            </div>
          )}

          {interpret && (
            <div className="interpret-result">
              <div className="result-meta-bar">
                <span className="meta-pill">
                  <ShieldCheck size={14} /> {interpret.basis.benGuaName}
                  {interpret.basis.bianGuaName ? ` → ${interpret.basis.bianGuaName}` : ''}
                </span>
                <span className="meta-pill">
                  <Database size={14} /> {interpret.guideSeed.source?.mode === 'rule-only' ? '规则解读' : `模型解读 · ${interpret.model}`}
                  {interpret.fallbackReason && ` · ${FALLBACK_LABELS[interpret.fallbackReason]}`}
                  {interpret.cached && ' · 命中缓存'}
                </span>
                {interpret.usage && (
                  <span className="meta-pill">
                    tokens: {interpret.usage.promptTokens ?? 0} + {interpret.usage.completionTokens ?? 0}
                  </span>
                )}
              </div>

              <div className="interpret-text">{interpret.text}</div>

              <div className="result-footer">
                <small className="disclaimer-inline">
                  文化科普参考：卦象解读仅供传统文化启发，不替代本人客观决策。
                </small>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    onSendToGuide({
                      ...interpret.guideSeed,
                      question: chart.question,
                    })
                  }
                >
                  <span>转为「行动引导」可执行方案</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
