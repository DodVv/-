/**
 * M1 验收脚本：裸调引擎，不经过 Next、不经过任何 HTTP 层。
 *
 * 用法：npm run smoke            # 打印一张盘的摘要
 *      npm run smoke -- --json  # 打印完整 JSON（方便喂给下一步接口）
 */
import { generateChart } from '../lib/ziwei/algorithm';
import { generateTrueSolarChart } from '../lib/ziwei/chart-entry';

const asJson = process.argv.includes('--json');

// 已知出生信息（公历）：1990-06-15 未时，东经 116.4°（北京），男
const birth = {
  year: 1990,
  month: 6,
  day: 15,
  hour: 7, // 0=子 … 11=亥；这是「未时」的时辰支索引
  gender: 'male' as const,
  longitude: 116.4,
};

const chart = generateChart(birth);

if (asJson) {
  console.log(JSON.stringify(chart, null, 2));
  process.exit(0);
}

const BRANCH = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function palaceLine(p: (typeof chart.palaces)[number]) {
  const majors = p.stars.filter((s) => s.type === 'major').map((s) => s.name).join('') || '（空宫）';
  const stars = p.stars
    .map((s) => `${s.name}${s.brightnessRaw ? `(${s.brightnessRaw})` : ''}${s.siHua ? `[${s.siHua}]` : ''}`)
    .join(' ');
  return `${BRANCH[p.branch]}宫 ${p.name}  主星：${majors}\n              ${stars}`;
}

console.log('=== 排盘冒烟 ===');
console.log(`出生：${birth.year}-${birth.month}-${birth.day} ${BRANCH[birth.hour]}时（时辰索引 ${birth.hour}）${birth.gender === 'male' ? '男' : '女'}`);
console.log(`农历：${chart.lunarInfo.lunarYear}年${chart.lunarInfo.lunarMonth}月${chart.lunarInfo.lunarDay}日${chart.lunarInfo.isLeapMonth ? '（闰）' : ''}`);
console.log(`四柱：${(chart.lunarInfo.fourPillars || []).join(' ')}`);
console.log(`命宫：${BRANCH[chart.mingGongBranch]}　身宫：${BRANCH[chart.shenGongBranch]}　五行局：${chart.wuxingJuName}　紫微：${BRANCH[chart.ziweiPos]}`);
console.log('');
for (const p of chart.palaces) console.log(palaceLine(p));
console.log('');
console.log(`大限：${chart.daXians.map((d) => `${d.startAge}-${d.endAge}${BRANCH[d.palaceBranch]}`).join(' → ')}`);

// 真太阳时入口：钟点走第二个参数（不是塞进第一个对象）
const trueSolar = generateTrueSolarChart(
  { year: 1990, month: 6, day: 15, hour: 0, gender: 'male', longitude: 116.4 },
  { year: 1990, month: 6, day: 15, clockHour: 14, clockMinute: 30 },
);
console.log('');
console.log(`真太阳时入口：14:30 @东经116.4° → 时辰索引 ${trueSolar.birthInfo.hour}（${BRANCH[trueSolar.birthInfo.hour]}时）`);
