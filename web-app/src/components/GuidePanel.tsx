import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  HelpCircle,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  Target,
} from 'lucide-react';
import { chartApi, getStoredUserId } from '../api/client';
import {
  TOPICS,
  TOPIC_LABELS,
  type GuideListItem,
  type GuideResponse,
  type Horizon,
  type InterpretResponse,
  type Mood,
  type ReviewResult,
  type TopicKey,
  type ZiweiChart,
} from '../types/chart';

import { MethodologyNotes } from './MethodologyNotes';
import type { DivineGuidePayload } from './DivinePanel';

interface GuidePanelProps {
  chartId: string | null;
  chart: ZiweiChart | null;
  seedInterpret: InterpretResponse | null;
  seedDivine: DivineGuidePayload | null;
  onClearSeed: () => void;
}

const MOOD_OPTIONS: Array<{ value: Mood; label: string }> = [
  { value: 'calm', label: '平静理性' },
  { value: 'anxious', label: '有些焦虑' },
  { value: 'eager', label: '急切想推进' },
  { value: 'low', label: '精力偏低' },
  { value: 'unknown', label: '暂不说明' },
];

const HORIZON_OPTIONS: Array<{ value: Horizon; label: string }> = [
  { value: 'today', label: '今天（24小时）' },
  { value: 'week', label: '本周（7天）' },
  { value: 'month', label: '本月（30天）' },
];

function formatGuideTime(value: string): string {
  return new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'short' });
}

export function GuidePanel({
  chartId,
  chart,
  seedInterpret,
  seedDivine,
  onClearSeed,
}: GuidePanelProps) {
  const [userQuestion, setUserQuestion] = useState('');
  const [hypothesisText, setHypothesisText] = useState('');
  const [topic, setTopic] = useState<TopicKey>('career');
  const [mood, setMood] = useState<Mood>('calm');
  const [horizon, setHorizon] = useState<Horizon>('week');
  const [mode, setMode] = useState<'auto' | 'rule-only' | 'llm'>('auto');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideRes, setGuideRes] = useState<GuideResponse | null>(null);
  const [history, setHistory] = useState<GuideListItem[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [followup, setFollowup] = useState<Awaited<ReturnType<typeof chartApi.reviewGuide>>['followup']>();
  const [useFollowup, setUseFollowup] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  useEffect(() => {
    if (seedInterpret) {
      setTopic(seedInterpret.topic);
      setHypothesisText(seedInterpret.text);
      if (seedInterpret.question) {
        setUserQuestion(seedInterpret.question);
      }
    }
  }, [seedInterpret]);

  useEffect(() => {
    if (seedDivine) {
      setHypothesisText(seedDivine.statement);
      setUserQuestion(seedDivine.question);
    }
  }, [seedDivine]);

  const loadHistory = async () => {
    try {
      const res = await chartApi.listGuides(10, 0);
      setHistory(res.items);
    } catch {
      // 后端未连接时静默保留空列表
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userQuestion.trim() && !hypothesisText.trim()) {
      setError('请至少输入当前想解决的具体问题，或从命理解读带入假说文本');
      return;
    }

    setLoading(true);
    setError(null);
    setReviewMsg(null);
    try {
      const mingPalace = chart?.palaces.find((p) => p.branch === chart.mingGongBranch);
      const isDivine = Boolean(seedDivine);
      const res = await chartApi.createGuide({
        ...(hypothesisText.trim()
          ? {
              divinationHypothesis: {
                branch: isDivine ? 'divine' : 'chart',
                ...(!isDivine ? { topic } : {}),
                statement: hypothesisText.trim().slice(0, 1200),
                ...(seedInterpret && !isDivine
                  ? {
                      source: {
                        endpoint: '/api/chart/interpret',
                        chartHash: seedInterpret.chartHash,
                        promptVersion: seedInterpret.promptVersion,
                        model: seedInterpret.model,
                      },
                    }
                  : {}),
                ...(isDivine && seedDivine
                  ? {
                      ...(seedDivine.source && hypothesisText.trim() === seedDivine.statement
                        ? { source: seedDivine.source, structuredHint: seedDivine.structuredHint }
                        : { structuredHint: { hexagram: seedDivine.structuredHint.hexagram } }),
                    }
                  : chart
                    ? {
                        structuredHint: {
                          mingGongBranch: chart.mingGongBranch,
                          wuxingJuName: chart.wuxingJuName,
                          mainStars: mingPalace?.stars
                            .filter((s) => s.type === 'major')
                            .map((s) => s.name)
                            .slice(0, 6),
                        },
                      }
                    : {}),
              },
            }
          : {}),
        ...(userQuestion.trim() ? { userQuestion: userQuestion.trim().slice(0, 200) } : {}),
        context: {
          userId: getStoredUserId(),
          locale: 'zh-CN',
          mood,
          ...(chartId ? { chartId } : {}),
          ...(useFollowup && followup ? { historySummary: [followup] } : {}),
        },
        options: {
          mode,
          horizon,
        },
      });
      setGuideRes(res);
      setReviewNote('');
      setFollowup(undefined);
      setUseFollowup(false);
      void loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成行动引导失败');
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (result: ReviewResult) => {
    if (!guideRes?.guideId || reviewing) return;
    setReviewing(true);
    setError(null);
    try {
      const res = await chartApi.reviewGuide({
        guideId: guideRes.guideId,
        result,
        note: reviewNote.trim() || undefined,
      });
      setFollowup(res.followup);
      setReviewMsg(res.nextSuggestion ?? '已记录本次行动复盘');
      void loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交复盘失败');
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="guide-layout">
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Compass size={18} />
            <h2>行动引导分支（唯物主义可执行转译）</h2>
          </div>
          <span className="panel-tag">命理结论视作假说 · 三栏事实分离</span>
        </div>

        <p className="guide-intro">
          本模块把命理参考或你的现实困扰，转译为「<strong>用户陈述 / 推断 / 未知</strong>」、定位唯一主要矛盾，并输出一条可观察、可停止的<strong>主攻行动</strong>。
        </p>

        <form onSubmit={handleSubmit} className="guide-form">
          <label className="field">
            <span>你当前面临的具体现实问题（≤200 字）</span>
            <input
              type="text"
              maxLength={200}
              placeholder="例如：正在犹豫今年要不要换工作，手头有两个方向难以取舍"
              value={userQuestion}
              onChange={(e) => setUserQuestion(e.target.value)}
            />
          </label>

          <div className="field">
            <div className="label-between">
              <span>待检验的命理假说文本（可选，可从排盘解读页一键带入）</span>
              {(seedInterpret || seedDivine) && (
                <button type="button" className="mini-btn" onClick={() => { setHypothesisText(''); onClearSeed(); }}>
                  清除带入
                </button>
              )}
            </div>
            <textarea
              rows={3}
              maxLength={1200}
              placeholder="粘贴或从排盘页带入解读原文，系统会将其严格隔离在假说与推断区，不混入客观事实..."
              value={hypothesisText}
              onChange={(e) => setHypothesisText(e.target.value)}
            />
          </div>

          <div className="field-row four-col">
            <label className="field">
              <span>关联主题</span>
              <select value={topic} onChange={(e) => setTopic(e.target.value as TopicKey)}>
                {TOPICS.map((k) => (
                  <option key={k} value={k}>
                    {TOPIC_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>当前状态</span>
              <select value={mood} onChange={(e) => setMood(e.target.value as Mood)}>
                {MOOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>行动周期</span>
              <select value={horizon} onChange={(e) => setHorizon(e.target.value as Horizon)}>
                {HORIZON_OPTIONS.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>生成模式</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'auto' | 'rule-only' | 'llm')}
              >
                <option value="auto">auto（自动）</option>
                <option value="rule-only">rule-only（纯规则保底）</option>
                <option value="llm">llm（大模型）</option>
              </select>
            </label>
          </div>

          {error && <div className="alert error">{error}</div>}

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <RefreshCw size={15} className="spin" /> : <Target size={15} />}
            <span>{loading ? '拆解矛盾与行动中...' : '生成结构化行动方案'}</span>
          </button>
        </form>
      </section>

      {guideRes && (
        <section className="panel guide-result">
          <div className="panel-header">
            <div className="panel-title">
              <Target size={18} />
              <h2>可执行方案输出</h2>
            </div>
            <div className="result-meta-bar">
              <span className="meta-pill">模式：{guideRes.meta.mode}</span>
              <span className="meta-pill">置信度：{guideRes.analysis.confidence}</span>
              <span className="meta-pill">{guideRes.meta.elapsedMs} ms</span>
            </div>
          </div>

          <div className="restatement-box">
            <strong>问题校准复述：</strong>
            {guideRes.analysis.restatement}
          </div>

          {/* 三栏事实分离 */}
          <div className="ledger-grid">
            <div className="ledger-col facts">
              <h3>
                <CheckCircle2 size={15} /> 用户陈述
              </h3>
              <ul>
                {guideRes.analysis.evidenceLedger.verifiedFacts.map((f, idx) => (
                  <li key={idx}>{f.text}</li>
                ))}
              </ul>
            </div>
            <div className="ledger-col inferences">
              <h3>
                <Compass size={15} /> 推断与假说
              </h3>
              <ul>
                {guideRes.analysis.evidenceLedger.inferences.map((inf, idx) => (
                  <li key={idx}>
                    <div>{inf.text}</div>
                    <small>{inf.reasoning}</small>
                  </li>
                ))}
              </ul>
            </div>
            <div className="ledger-col unknowns">
              <h3>
                <HelpCircle size={15} /> 未知项（待补信息）
              </h3>
              <ul>
                {guideRes.analysis.evidenceLedger.unknowns.map((u, idx) => (
                  <li key={idx}>
                    <div>{u.text}</div>
                    <small>{u.whyItMatters}</small>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 主要矛盾与主攻行动 */}
          <div className="action-two-col">
            <div className="contradiction-card">
              <h3>唯一主要矛盾（{guideRes.analysis.contradiction.nature === 'antagonistic' ? '对抗性' : '非对抗性'}）</h3>
              <p className="principal-text">{guideRes.analysis.contradiction.principal.statement}</p>
              <small>{guideRes.analysis.contradiction.principal.why}</small>
            </div>

            <div className="main-action-card">
              <div className="action-badge">主攻行动 · 投入 {guideRes.actionPlan.mainAction.effort}</div>
              <h3>{guideRes.actionPlan.mainAction.what}</h3>
              <p><strong>为什么：</strong>{guideRes.actionPlan.mainAction.why}</p>
              <p><strong>何时做：</strong>{guideRes.actionPlan.mainAction.when}</p>
              <p><strong>可观察成功判据：</strong>{guideRes.actionPlan.mainAction.successCriteria}</p>
              {guideRes.actionPlan.actionDueAt && <p><strong>行动截止：</strong>{formatGuideTime(guideRes.actionPlan.actionDueAt)}</p>}
              {guideRes.actionPlan.nextReviewAt && <p><strong>建议复盘：</strong>{formatGuideTime(guideRes.actionPlan.nextReviewAt)}</p>}
              <p className="stop-line"><strong>停止条件：</strong>{guideRes.actionPlan.stopCondition}</p>
            </div>
          </div>

          {guideRes.actionPlan.deferred.length > 0 && (
            <div className="deferred-box">
              <h4>
                <PauseCircle size={15} /> 本次暂缓事项
              </h4>
              <ul>
                {guideRes.actionPlan.deferred.map((d, idx) => (
                  <li key={idx}>
                    <strong>{d.item}</strong> — {d.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 方法论说明：唯一展示经典原文的出口，默认折叠 */}
          <MethodologyNotes notes={guideRes.methodologyNotes} />

          {guideRes.guideId && <div className="review-bar">
            <label>执行后的观察
              <input value={reviewNote} maxLength={500} onChange={(e) => setReviewNote(e.target.value)} />
            </label>
            <button type="button" className="mini-btn" disabled={reviewing || loading} onClick={() => handleReview('done')}>
              已完成
            </button>
            <button type="button" className="mini-btn" disabled={reviewing || loading} onClick={() => handleReview('partial')}>
              部分完成
            </button>
            <button type="button" className="mini-btn" disabled={reviewing || loading} onClick={() => handleReview('not-done')}>
              未完成
            </button>
            {reviewMsg && <span className="review-tip">{reviewMsg}</span>}
            {followup && <button type="button" className="mini-btn" disabled={loading || reviewing} onClick={() => {
              setUseFollowup(true);
              setUserQuestion('结合上次的行动和复盘，下一步应该怎么调整？');
            }}>带入复盘继续分析</button>}
            {useFollowup && <span className="review-tip">已带入复盘，可修改问题后重新生成</span>}
          </div>}

          <div className="safety-note">
            <ShieldAlert size={14} />
            <span>{guideRes.safety.disclaimer}</span>
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <h2>最近行动引导记录</h2>
          </div>
          <div className="guide-history-list">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                className="history-row"
                disabled={loading || reviewing}
                onClick={async () => {
                  setError(null);
                  try {
                    const detail = await chartApi.getGuide(item.id);
                    setGuideRes(detail);
                    setReviewNote('');
                    setReviewMsg(null);
                    setFollowup(undefined);
                    setUseFollowup(false);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : '读取行动引导记录失败');
                  }
                }}
              >
                <div>
                  <strong>{item.mainAction ?? '行动引导方案'}</strong>
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                </div>
                <span className="panel-tag">{item.reviewResult ?? '待复盘'}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
