import { buildLiuyaoChart, simulateCoinThrows } from '../lib/liuyao/engine';

console.log('──── 1. 时间起卦（2026-12-08T11:00:00+08:00）────');
const timeChart = buildLiuyaoChart({
  datetime: '2026-12-08T11:00:00+08:00',
  question: '近期学业与技术项目推进节奏如何？',
  method: 'time',
});
console.log(`本卦：${timeChart.benGua.name}（${timeChart.benGua.palaceName}·${timeChart.benGua.rank}）`);
console.log(`变卦：${timeChart.bianGua?.name ?? '无'}`);
console.log(`月日：${timeChart.calendar.monthBranch}月 ${timeChart.calendar.dayStem}${timeChart.calendar.dayBranch}日 旬空=${timeChart.calendar.xunKong.join('')}`);

console.log('\n──── 2. 模拟手摇铜钱起卦 ────');
const throws = simulateCoinThrows();
const coinChart = buildLiuyaoChart({
  datetime: '2026-12-08T11:00:00+08:00',
  question: '跨团队协作沟通注意点',
  method: 'coin',
  throws,
});
console.log(`投掷值（初→上）：${throws.join(', ')}`);
console.log(`本卦：${coinChart.benGua.name} → 变卦：${coinChart.bianGua?.name ?? '六静卦'}`);
console.log(`推荐用神：${coinChart.analysis.recommendedYongShen.join('、')}  趋势：${coinChart.analysis.trendTag}`);
