import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Code2,
  Database,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { chartApi } from '../api/client';
import {
  TOPICS,
  TOPIC_LABELS,
  type InterpretResponse,
  type PromptPreviewResponse,
  type TopicKey,
  type ZiweiChart,
} from '../types/chart';

interface InterpretPanelProps {
  chartId: string | null;
  chart: ZiweiChart;
  onSendToGuide: (interpret: InterpretResponse) => void;
}

export function InterpretPanel({ chartId, chart, onSendToGuide }: InterpretPanelProps) {
  const [topic, setTopic] = useState<TopicKey>('overview');
  const [targetYear, setTargetYear] = useState<string>('2026');
  const [question, setQuestion] = useState<string>('');
  const [refresh, setRefresh] = useState<boolean>(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterpretResponse | null>(null);

  const [promptOpen, setPromptOpen] = useState(false);
  const [promptLoading, setPromptLoading] = useState(false);
  const [promptData, setPromptData] = useState<PromptPreviewResponse | null>(null);
  const interpretAbortRef = useRef<AbortController | null>(null);
  const promptAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    interpretAbortRef.current?.abort();
    promptAbortRef.current?.abort();
    setResult(null);
    setError(null);
    setPromptOpen(false);
    setPromptData(null);
    return () => {
      interpretAbortRef.current?.abort();
      promptAbortRef.current?.abort();
    };
  }, [chartId, chart]);

  const buildPayload = () => {
    const parsedYear = targetYear.trim() ? Number(targetYear.trim()) : undefined;
    return {
      ...(chartId ? { chartId } : { chart }),
      topic,
      ...(parsedYear && Number.isInteger(parsedYear) ? { targetYear: parsedYear } : {}),
      ...(question.trim() ? { question: question.trim() } : {}),
    };
  };

  const handleInterpret = async (e: React.FormEvent) => {
    e.preventDefault();
    interpretAbortRef.current?.abort();
    const controller = new AbortController();
    interpretAbortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await chartApi.interpret({
        ...buildPayload(),
        refresh,
      });
      if (controller.signal.aborted) return;
      setResult(res);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : '解读请求失败');
    } finally {
      if (interpretAbortRef.current === controller) {
        setLoading(false);
        interpretAbortRef.current = null;
      }
    }
  };

  const handlePreviewPrompt = async () => {
    if (promptOpen && promptData) {
      setPromptOpen(false);
      return;
    }
    promptAbortRef.current?.abort();
    const controller = new AbortController();
    promptAbortRef.current = controller;
    setPromptLoading(true);
    setError(null);
    try {
      const res = await chartApi.previewPrompt(buildPayload());
      if (controller.signal.aborted) return;
      setPromptData(res);
      setPromptOpen(true);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : '获取 Prompt 失败');
    } finally {
      if (promptAbortRef.current === controller) {
        setPromptLoading(false);
        promptAbortRef.current = null;
      }
    }
  };

  return (
    <section className="panel interpret-panel">
      <div className="panel-header">
        <div className="panel-title">
          <Brain size={18} />
          <h2>大模型文化解读（基于结构化盘面与格局约束）</h2>
        </div>
        <span className="panel-tag">13 维主题 · 防编造校验</span>
      </div>

      <form onSubmit={handleInterpret} className="interpret-form">
        <div className="topic-grid" role="radiogroup" aria-label="解读主题">
          {TOPICS.map((key) => (
            <button
              key={key}
              type="button"
              className={`topic-pill ${topic === key ? 'active' : ''}`}
              onClick={() => setTopic(key)}
            >
              {TOPIC_LABELS[key]}
            </button>
          ))}
        </div>

        <div className="interpret-controls">
          <label className="field year-field">
            <span>流年年份（可选）</span>
            <div className="year-input-group">
              <input
                type="number"
                min={1900}
                max={2100}
                placeholder="如 2026"
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
              />
              <button type="button" className="mini-btn" onClick={() => setTargetYear('2026')}>
                2026
              </button>
              <button type="button" className="mini-btn" onClick={() => setTargetYear('2027')}>
                2027
              </button>
              <button type="button" className="mini-btn" onClick={() => setTargetYear('')}>
                不限
              </button>
            </div>
          </label>

          <label className="field question-field">
            <span>重点关注问题（可选，≤200 字）</span>
            <input
              type="text"
              maxLength={200}
              placeholder="例如：近期职业发展节奏与注意事项？"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
        </div>

        <div className="interpret-actions">
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={refresh}
              onChange={(e) => setRefresh(e.target.checked)}
            />
            <span>绕过缓存重新生成</span>
          </label>

          <div className="btn-group">
            <button
              type="button"
              className="btn-ghost"
              onClick={handlePreviewPrompt}
              disabled={promptLoading}
            >
              <Code2 size={15} />
              <span>{promptLoading ? '加载中...' : promptOpen ? '收起依据 Prompt' : '核对发送 Prompt'}</span>
            </button>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? <RefreshCw size={15} className="spin" /> : <Send size={15} />}
              <span>{loading ? '模型解读中...' : `生成「${TOPIC_LABELS[topic]}」解读`}</span>
            </button>
          </div>
        </div>
      </form>

      {error && <div className="alert error">{error}</div>}

      {promptOpen && promptData && (
        <div className="prompt-preview-box">
          <div className="prompt-preview-head">
            <strong>实际发往模型的约束 Prompt（{promptData.label}）</strong>
            <span>用于核对「模型仅基于盘面与规则进行语言组织」</span>
          </div>
          <details open>
            <summary>System Prompt</summary>
            <pre>{promptData.system}</pre>
          </details>
          <details>
            <summary>User Prompt（结构化命盘输入）</summary>
            <pre>{promptData.user}</pre>
          </details>
        </div>
      )}

      {result && (
        <div className="interpret-result">
          <div className="result-meta-bar">
            <span className="meta-pill">
              <ShieldCheck size={14} /> {result.label}
              {result.targetYear ? ` · ${result.targetYear} (${result.basis.targetYearGanZhi ?? ''})` : ''}
            </span>
            <span className="meta-pill">
              <Database size={14} /> {result.model} · {result.cached ? '命中缓存' : '实时生成'}
            </span>
            {result.usage && (
              <span className="meta-pill">
                tokens: {result.usage.promptTokens ?? 0} + {result.usage.completionTokens ?? 0}
              </span>
            )}
          </div>

          <div className="basis-chips">
            <span>命宫 {result.basis.mingPalace}</span>
            <span>身宫 {result.basis.shenPalace}</span>
            <span>{result.basis.wuxingJu}</span>
            <span>{result.basis.daXianText}</span>
            {result.basis.patterns.slice(0, 4).map((p) => (
              <span key={p.name} className="basis-pattern">
                格局：{p.name}
              </span>
            ))}
          </div>

          {result.question && (
            <div className="result-question">关注问题：{result.question}</div>
          )}

          <div className="interpret-text">{result.text}</div>

          <div className="result-footer">
            <small className="disclaimer-inline">
              文化科普参考：上述内容基于排盘结构与古籍格局规则整理，不构成医疗、投资、婚恋或职业决策建议。
            </small>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onSendToGuide(result)}
            >
              <span>转为「行动引导」可执行方案</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
