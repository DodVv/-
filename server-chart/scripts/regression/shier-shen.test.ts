/**
 * 十二神公式回归 —— M1 抽取版。
 *
 * 原测试（ziwei-doushu `scripts/regression/shier-shen.test.ts`）同时覆盖
 * ① 岁前/将前/博士十二神的公式，② PalaceCell / ChartBoard 的展示层渲染。
 * 后端仓库只保留 ①：② 依赖 React 组件与前端目录，属于前端工程的回归，
 * 不在 `server-chart/` 内，后续由鸿蒙端/Web 端自己的测试承接。
 */
import assert from 'node:assert/strict';
import { generateChart } from '../../lib/ziwei/algorithm';
import {
  SUI_QIAN_SHEN, JIANG_QIAN_SHEN, BOSHI_SHEN,
  suiQianShenByBranch, jiangQianShenByBranch, boshiShenByStem, jiangXingBranch,
  suiQianShenName, jiangQianShenName, boshiShenName,
} from '../../lib/ziwei/shier-shen';

// ── 单元：岁前十二神，岁建落起点支、顺行十二宫 ──
const suiZi = suiQianShenByBranch(0); // 子年
assert.equal(SUI_QIAN_SHEN[suiZi[0]], '岁建', '子年子宫应为岁建');
assert.equal(SUI_QIAN_SHEN[suiZi[1]], '晦气', '子年丑宫应为晦气');
assert.equal(SUI_QIAN_SHEN[suiZi[6]], '岁破', '岁破必在岁建对宫');
assert.equal(SUI_QIAN_SHEN[suiZi[7]], '龙德', '子年未宫应为龙德');

// ── 单元：将前十二神，将星起三合帝旺位 ──
assert.equal(jiangXingBranch(0), 0, '子年将星在子');
assert.equal(jiangXingBranch(4), 0, '辰年将星在子');
assert.equal(jiangXingBranch(8), 0, '申年将星在子');
assert.equal(jiangXingBranch(2), 6, '寅年将星在午');
assert.equal(jiangXingBranch(5), 9, '巳年将星在酉');
assert.equal(jiangXingBranch(11), 3, '亥年将星在卯');
const jiangZi = jiangQianShenByBranch(0);
assert.equal(JIANG_QIAN_SHEN[jiangZi[0]], '将星', '子年子宫应为将星');
assert.equal(JIANG_QIAN_SHEN[jiangZi[1]], '攀鞍', '子年丑宫应为攀鞍');
assert.equal(JIANG_QIAN_SHEN[jiangZi[5]], '劫煞', '子年巳宫应为劫煞');
const jiangYin = jiangQianShenByBranch(2); // 寅年，将星在午
assert.equal(JIANG_QIAN_SHEN[jiangYin[6]], '将星', '寅年午宫应为将星');
assert.equal(JIANG_QIAN_SHEN[jiangYin[11]], '劫煞', '寅年亥宫应为劫煞');

// ── 单元：博士十二神，从生年禄存起，阳男阴女顺、阴男阳女逆 ──
const boshiJiaMale = boshiShenByStem(0, 'male'); // 甲年阳男，禄存在寅，顺行
assert.equal(BOSHI_SHEN[boshiJiaMale[2]], '博士', '甲年阳男寅宫应为博士');
assert.equal(BOSHI_SHEN[boshiJiaMale[3]], '力士', '甲年阳男卯宫应为力士');
assert.equal(BOSHI_SHEN[boshiJiaMale[11]], '大耗', '甲年阳男亥宫应为大耗（博士顺数第10）');
const boshiJiaFemale = boshiShenByStem(0, 'female'); // 甲年阳女，逆行
assert.equal(BOSHI_SHEN[boshiJiaFemale[2]], '博士', '甲年阳女寅宫应为博士');
assert.equal(BOSHI_SHEN[boshiJiaFemale[1]], '力士', '甲年阳女丑宫应为力士（逆行）');
const boshiYiMale = boshiShenByStem(1, 'male'); // 乙年阴男，禄存在卯，逆行
assert.equal(BOSHI_SHEN[boshiYiMale[3]], '博士', '乙年阴男卯宫应为博士');
assert.equal(BOSHI_SHEN[boshiYiMale[2]], '力士', '乙年阴男寅宫应为力士（逆行）');

// ── 整盘：十二宫上三组神煞各 12 个互不重复，且与落宫规则一致 ──
// 1990-05-15 午时男：庚午年（年干庚=6，年支午=6），阳男。
const chart = generateChart({ year: 1990, month: 5, day: 15, hour: 6, gender: 'male', longitude: 120 });
assert.equal(chart.lunarInfo.yearBranch, 6, '1990 年应为午年');
assert.equal(chart.lunarInfo.yearStem, 6, '1990 年应为庚年');

const suiNames = new Set<string>();
const jiangNames = new Set<string>();
const boshiNames = new Set<string>();
for (const palace of chart.palaces) {
  suiNames.add(suiQianShenName(chart.lunarInfo.yearBranch, palace.branch));
  jiangNames.add(jiangQianShenName(chart.lunarInfo.yearBranch, palace.branch));
  boshiNames.add(boshiShenName(chart.lunarInfo.yearStem, chart.birthInfo.gender, palace.branch));
}
assert.equal(suiNames.size, 12, '岁前十二神在十二宫不得重复');
assert.equal(jiangNames.size, 12, '将前十二神在十二宫不得重复');
assert.equal(boshiNames.size, 12, '博士十二神在十二宫不得重复');

assert.equal(suiQianShenName(chart.lunarInfo.yearBranch, 6), '岁建', '午年午宫应为岁建');
assert.equal(suiQianShenName(chart.lunarInfo.yearBranch, 0), '岁破', '午年子宫（对宫）应为岁破');
assert.equal(jiangQianShenName(chart.lunarInfo.yearBranch, 6), '将星', '午年（寅午戌）将星在午');
assert.equal(boshiShenName(chart.lunarInfo.yearStem, 'male', 8), '博士', '庚年禄存在申，阳男申宫应为博士');
assert.equal(boshiShenName(chart.lunarInfo.yearStem, 'male', 9), '力士', '庚年阳男顺行，酉宫应为力士');
assert.equal(boshiShenName(chart.lunarInfo.yearStem, 'male', 6), '伏兵', '庚年阳男午宫应为伏兵');

// 阴女顺行：1991-05-15 午时女，辛未年（年干辛=7，年支未=7），禄存在酉。
const chartF = generateChart({ year: 1991, month: 5, day: 15, hour: 6, gender: 'female', longitude: 120 });
assert.equal(chartF.lunarInfo.yearStem, 7, '1991 年应为辛年');
assert.equal(boshiShenName(chartF.lunarInfo.yearStem, 'female', 9), '博士', '辛年禄存在酉，阴女酉宫应为博士');
assert.equal(boshiShenName(chartF.lunarInfo.yearStem, 'female', 10), '力士', '辛年阴女顺行，戌宫应为力士');
assert.equal(suiQianShenName(chartF.lunarInfo.yearBranch, 7), '岁建', '未年未宫应为岁建');

console.log('✓ 岁前/将前/博士十二神公式回归通过（展示层渲染已移交前端工程）');
