/**
 * 生成鸿蒙端的内置示例盘：harmony-app/entry/src/main/ets/data/SampleChart.ets
 *
 * 用途：DevEco 里第一次运行 App 时，即使没起后端也能看到一张真实命盘与格局分析。
 * 数据来自本仓库引擎真实排盘（1990-06-15 14:30 男，东经 116.4°），只保留 UI 需要的字段。
 *
 * 用法：npm run gen:harmony-sample
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChart } from '../src/services/chart-service';

const here = dirname(fileURLToPath(import.meta.url));
const outFile = resolve(here, '..', '..', 'harmony-app', 'entry', 'src', 'main', 'ets', 'data', 'SampleChart.ets');

const result = buildChart({
  name: '示例',
  gender: 'male',
  year: 1990,
  month: 6,
  day: 15,
  clockHour: 14,
  clockMinute: 30,
  longitude: 116.4,
});

const chart = result.chart;
const round = (n: number): number => Math.round(n * 100) / 100;

const palaces = [...chart.palaces]
  .sort((a, b) => a.branch - b.branch)
  .map((p) => {
    const out: Record<string, unknown> = {
      branch: p.branch,
      stem: p.stem,
      name: p.name,
      isEmpty: p.isEmpty === true,
      isCurrentDaXian: p.isCurrentDaXian === true,
      isShenGong: p.isShenGong === true,
      stars: p.stars.map((s) => {
        const star: { name: string; type: string; brightnessRaw?: string; siHua?: string } = {
          name: s.name,
          type: s.type,
        };
        if (s.brightnessRaw) star.brightnessRaw = s.brightnessRaw;
        if (s.siHua) star.siHua = s.siHua;
        return star;
      }),
    };
    if (p.daXianAge) out.daXianAge = p.daXianAge;
    if (p.borrowedFromName) out.borrowedFromName = p.borrowedFromName;
    if (p.borrowedStars?.length) out.borrowedStars = p.borrowedStars;
    return out;
  });

const chartData = {
  birthInfo: {
    year: chart.birthInfo.year,
    month: chart.birthInfo.month,
    day: chart.birthInfo.day,
    hour: chart.birthInfo.hour,
    gender: chart.birthInfo.gender,
  },
  lunarInfo: {
    lunarYear: chart.lunarInfo.lunarYear,
    lunarMonth: chart.lunarInfo.lunarMonth,
    lunarDay: chart.lunarInfo.lunarDay,
    isLeapMonth: chart.lunarInfo.isLeapMonth,
    fourPillars: chart.lunarInfo.fourPillars ?? [],
  },
  mingGongBranch: chart.mingGongBranch,
  shenGongBranch: chart.shenGongBranch,
  wuxingJuName: chart.wuxingJuName,
  palaces,
  daXians: chart.daXians.map((d) => ({
    startAge: d.startAge,
    endAge: d.endAge,
    palaceBranch: d.palaceBranch,
    palaceName: d.palaceName,
  })),
  currentAge: chart.currentAge,
  currentDaXianIndex: chart.currentDaXianIndex,
  mingZhu: chart.mingZhu,
  shenZhu: chart.shenZhu,
  yinYangGender: chart.yinYangGender,
};

const metaData = {
  trueSolarUsed: result.meta.trueSolarUsed,
  longitude: round(result.meta.longitude),
  longitudeCorrectionMinutes: round(result.meta.longitudeCorrectionMinutes),
  equationOfTimeMinutes: round(result.meta.equationOfTimeMinutes),
  branch: result.meta.branch,
  dayOffset: result.meta.dayOffset,
  unknownTime: result.meta.unknownTime,
  warnings: result.meta.warnings,
};

const source = `// ⚠️ 此文件由 server-chart 的 npm run gen:harmony-sample 自动生成，请勿手改。
// 数据来源：server-chart 引擎实测排盘（1990-06-15 14:30 男，东经 116.4°）。
import type { ChartAnalysis, ChartData, ChartMeta } from '../model/ChartData';

export const SAMPLE_META: ChartMeta = ${JSON.stringify(metaData, null, 2)};

export const SAMPLE_CHART: ChartData = ${JSON.stringify(chartData, null, 2)};

export const SAMPLE_ANALYSIS: ChartAnalysis = ${JSON.stringify(result.analysis, null, 2)};
`;

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, source, 'utf8');
console.log(`generated: ${outFile} (${source.length} bytes)`);
