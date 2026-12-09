import { useCallback, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { chartApi, getStoredUserId, setStoredUserId } from './api/client';
import { BirthFormPanel } from './components/BirthFormPanel';
import { DivinePanel, type DivineGuidePayload } from './components/DivinePanel';
import { GuidePanel } from './components/GuidePanel';
import { HeaderBar, type ActiveTab } from './components/HeaderBar';
import { HistoryPanel } from './components/HistoryPanel';
import { InterpretPanel } from './components/InterpretPanel';
import { PalaceDetailPanel } from './components/PalaceDetailPanel';
import { ZiweiBoard } from './components/ZiweiBoard';
import { BIRTH_DEMO_PRESETS, getDaysInMonth, type BirthFormValues } from './data/presets';
import type {
  BirthInputPayload,
  ChartAnalysis,
  ChartMeta,
  DaXian,
  HealthStatus,
  InterpretResponse,
  ZiweiChart,
} from './types/chart';

function parseIntInRange(raw: string, min: number, max: number): number | null {
  const cleaned = raw.trim();
  if (!cleaned || !/^\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function validateAndToChartPayload(
  values: BirthFormValues,
  save: boolean,
): { payload?: BirthInputPayload; error?: string } {
  const year = parseIntInRange(values.year, 1900, 2100);
  if (year === null) return { error: '请选择有效的公历年份（1900–2100）' };

  const month = parseIntInRange(values.month, 1, 12);
  if (month === null) return { error: '请选择有效的月份（1–12）' };

  const maxDay = getDaysInMonth(year, month);
  const day = parseIntInRange(values.day, 1, maxDay);
  if (day === null) return { error: `${year} 年 ${month} 月的出生日需在 1–${maxDay} 之间` };

  let clockHour: number | undefined;
  let clockMinute: number | undefined;
  if (!values.unknownTime) {
    const h = parseIntInRange(values.clockHour, 0, 23);
    if (h === null) return { error: '请填写出生钟点小时（0–23），或勾选「时辰不详」' };
    const m = parseIntInRange(values.clockMinute, 0, 59);
    if (m === null) return { error: '请填写出生分钟（0–59），或勾选「时辰不详」' };
    clockHour = h;
    clockMinute = m;
  }

  let longitude: number | undefined;
  if (values.longitude.trim()) {
    const lon = Number(values.longitude.trim());
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      return { error: '经度必须是 -180 到 180 之间的数字' };
    }
    longitude = lon;
  }

  return {
    payload: {
      ...(values.name.trim() ? { name: values.name.trim() } : {}),
      gender: values.gender,
      year,
      month,
      day,
      unknownTime: values.unknownTime,
      ...(!values.unknownTime ? { clockHour, clockMinute } : {}),
      ...(values.city.trim() ? { city: values.city.trim() } : {}),
      ...(longitude !== undefined ? { longitude } : {}),
      leapMonth: values.leapMonth,
      save,
    },
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('chart');
  const [userId, setUserId] = useState<string>(() => getStoredUserId());

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [formValues, setFormValues] = useState<BirthFormValues>(() => ({
    ...BIRTH_DEMO_PRESETS[0].values,
  }));
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  const [chartId, setChartId] = useState<string | null>(null);
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [meta, setMeta] = useState<ChartMeta | null>(null);
  const [analysis, setAnalysis] = useState<ChartAnalysis | null>(null);

  const [selectedBranch, setSelectedBranch] = useState<number>(0);
  const [activeDaXian, setActiveDaXian] = useState<DaXian | null>(null);
  const [seedInterpret, setSeedInterpret] = useState<InterpretResponse | null>(null);
  const [seedDivine, setSeedDivine] = useState<DivineGuidePayload | null>(null);
  const [chartAbort, setChartAbort] = useState<AbortController | null>(null);
  const chartAbortRef = useRef<AbortController | null>(null);

  useEffect(() => () => chartAbortRef.current?.abort(), []);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await chartApi.getHealth();
      setHealth(h);
      setHealthError(null);
      return true;
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : '后端连接失败');
      return false;
    }
  }, []);

  const runChart = useCallback(async (values: BirthFormValues, save: boolean) => {
    // 用 ref 保存当前代次，避免把 chartAbort 放进依赖后反复触发自动排盘。
    chartAbortRef.current?.abort();
    const controller = new AbortController();
    chartAbortRef.current = controller;
    setChartAbort(controller);

    const { payload, error } = validateAndToChartPayload(values, save);
    if (!payload) {
      setChartError(error ?? '请检查出生信息输入');
      setChartLoading(false);
      return;
    }
    setChartLoading(true);
    setChartError(null);
    try {
      const res = await chartApi.createChart(payload);
      if (controller.signal.aborted) return;
      setChartId(res.chartId);
      setChart(res.chart);
      setMeta(res.meta);
      setAnalysis(res.analysis);
      setSelectedBranch(res.chart.mingGongBranch);
      setActiveDaXian(res.analysis.currentDaXian);
    } catch (err) {
      if (controller.signal.aborted) return;
      setChartError(err instanceof Error ? err.message : '排盘请求失败');
    } finally {
      if (chartAbortRef.current === controller) {
        if (!controller.signal.aborted) setChartLoading(false);
        chartAbortRef.current = null;
        setChartAbort(null);
      }
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const ok = await refreshHealth();
      if (ok) {
        await runChart(BIRTH_DEMO_PRESETS[0].values, false);
      }
    })();
  }, [refreshHealth, runChart]);

  const handleLoadHistoryChart = async (id: string) => {
    chartAbortRef.current?.abort();
    const controller = new AbortController();
    chartAbortRef.current = controller;
    setChartAbort(controller);
    setChartLoading(true);
    setChartError(null);
    try {
      const detail = await chartApi.getChart(id);
      if (controller.signal.aborted) return;
      setChartId(detail.id);
      setChart(detail.chart);
      setAnalysis(detail.analysis);
      setMeta(null);
      setSelectedBranch(detail.chart.mingGongBranch);
      setActiveDaXian(detail.analysis.currentDaXian);
      setActiveTab('chart');
    } catch (err) {
      if (controller.signal.aborted) return;
      setChartError(err instanceof Error ? err.message : '加载命盘失败');
    } finally {
      if (chartAbortRef.current === controller) {
        if (!controller.signal.aborted) setChartLoading(false);
        chartAbortRef.current = null;
        setChartAbort(null);
      }
    }
  };

  const handleChangeUserId = (next: string) => {
    try {
      const saved = setStoredUserId(next);
      chartAbortRef.current?.abort();
      chartAbortRef.current = null;
      setChartAbort(null);
      setChartLoading(false);
      setUserId(saved);
      // 清空所有用户相关状态，并卸载旧用户的面板及其未完成请求。
      setChartId(null);
      setChart(null);
      setMeta(null);
      setAnalysis(null);
      setSelectedBranch(0);
      setActiveDaXian(null);
      setSeedInterpret(null);
      setSeedDivine(null);
      setChartError(null);
      void refreshHealth();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '用户 ID 无效');
    }
  };

  return (
    <div className="app-shell">
      <HeaderBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        health={health}
        healthError={healthError}
        onRefreshHealth={() => void refreshHealth()}
        userId={userId}
        onChangeUserId={handleChangeUserId}
      />

      <main className="main-container">
        <div className="compliance-banner">
          <Info size={15} />
          <span>
            传统术数文化科普与算法演示工具：排盘依据真太阳时与紫微斗数规则引擎计算，所有解读仅供文化参考，不作为医疗、投资、婚恋或求职决策依据。
          </span>
        </div>

        {activeTab === 'chart' && (
          <div className="workspace-stack">
            <div className="chart-top-layout">
              <BirthFormPanel
                values={formValues}
                onChange={setFormValues}
                onSubmit={() => void runChart(formValues, true)}
                loading={chartLoading || chartAbort !== null}
                error={chartError}
                meta={meta}
              />

              {chart && analysis ? (
                <ZiweiBoard
                  chart={chart}
                  analysis={analysis}
                  selectedBranch={selectedBranch}
                  onSelectBranch={setSelectedBranch}
                  activeDaXian={activeDaXian}
                  onSelectDaXian={setActiveDaXian}
                />
              ) : (
                <section className="panel board-placeholder">
                  <h2>等待排盘数据</h2>
                  <p>
                    请确认后端服务已启动：在 <code>server-chart/</code> 目录运行{' '}
                    <code>npm run dev</code>（默认监听 <code>127.0.0.1:8787</code>），随后点击左侧「开始排盘并保存」。
                  </p>
                </section>
              )}
            </div>

            {chart && analysis && (
              <>
                <PalaceDetailPanel
                  chart={chart}
                  analysis={analysis}
                  selectedBranch={selectedBranch}
                  onSelectBranch={setSelectedBranch}
                />
                <InterpretPanel
                  key={userId}
                  chartId={chartId}
                  chart={chart}
                  onSendToGuide={(interpret) => {
                    setSeedDivine(null);
                    setSeedInterpret(interpret);
                    setActiveTab('guide');
                  }}
                />
              </>
            )}
          </div>
        )}

        {activeTab === 'divine' && (
          <DivinePanel
            key={userId}
            onSendToGuide={(payload) => {
              setSeedInterpret(null);
              setSeedDivine(payload);
              setActiveTab('guide');
            }}
          />
        )}

        {activeTab === 'guide' && (
          <GuidePanel
            key={userId}
            chartId={chartId}
            chart={chart}
            seedInterpret={seedInterpret}
            seedDivine={seedDivine}
            onClearSeed={() => {
              setSeedInterpret(null);
              setSeedDivine(null);
            }}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPanel key={userId} activeChartId={chartId} onLoadChart={handleLoadHistoryChart} />
        )}
      </main>
    </div>
  );
}
