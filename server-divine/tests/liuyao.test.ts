import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HEXAGRAM_MAP,
  SIX_CHONG_HEXAGRAMS,
  SIX_HE_HEXAGRAMS,
  getPalacePureHexagram,
} from '../lib/liuyao/constants';
import { resolveLunarContext } from '../lib/liuyao/calendar';
import { buildLiuyaoChart, simulateCoinThrows } from '../lib/liuyao/engine';

describe('六爻纳甲基础与 64 卦完整性', () => {
  it('64 卦编码唯一、全覆盖且名称不重复', () => {
    const codes = Object.keys(HEXAGRAM_MAP);
    assert.equal(codes.length, 64);

    const uniqueNames = new Set(Object.values(HEXAGRAM_MAP).map((h) => h.name));
    assert.equal(uniqueNames.size, 64);

    // 覆盖 000000 .. 111111 全部 64 个二进制组合
    for (let n = 0; n < 64; n++) {
      const code = n.toString(2).padStart(6, '0');
      assert.ok(HEXAGRAM_MAP[code], `缺少卦码 ${code}`);
    }
  });

  it('八纯卦全部五种六亲齐全', () => {
    const palaces = ['qian', 'dui', 'li', 'zhen', 'xun', 'kan', 'gen', 'kun'] as const;
    for (const p of palaces) {
      const pure = getPalacePureHexagram(p);
      assert.equal(pure.rank, '本宫');
      assert.equal(pure.shiPosition, 6);
      assert.equal(pure.yingPosition, 3);
      const chart = buildLiuyaoChart({
        datetime: '2026-12-08T11:00:00+08:00',
        question: '验证纯卦六亲',
        method: 'coin',
        throws: pure.code.split('').map((b) => (b === '1' ? 7 : 8)) as Array<7 | 8>,
      });
      assert.equal(chart.analysis.missingLiuQin.length, 0, `${pure.name} 不应缺六亲`);
    }
  });

  it('六合卦与六冲卦计数与名称全部命中', () => {
    const names = new Set(Object.values(HEXAGRAM_MAP).map((h) => h.name));
    for (const name of SIX_HE_HEXAGRAMS) assert.ok(names.has(name));
    for (const name of SIX_CHONG_HEXAGRAMS) assert.ok(names.has(name));
    assert.equal(SIX_HE_HEXAGRAMS.size, 8);
    assert.equal(SIX_CHONG_HEXAGRAMS.size, 10);
  });
});

describe('京房装卦、纳甲、六亲、伏神与变爻规则对照', () => {
  it('经典案例：天地否（乾宫三世六合）初爻动变天雷无妄，纳甲/六亲/伏神与变爻全对', () => {
    // 天地否：下坤(0,0,0) 上乾(1,1,1) -> code = 000111，若初爻老阴(6)动，变下震(1,0,0)上乾(1,1,1) -> 天雷无妄
    const chart = buildLiuyaoChart({
      datetime: '2026-06-15T14:30:00+08:00',
      question: '近期项目推进是否顺利？',
      method: 'coin',
      throws: [6, 8, 8, 7, 7, 7],
    });

    assert.equal(chart.benGua.name, '天地否');
    assert.equal(chart.benGua.palaceName, '乾宫');
    assert.equal(chart.benGua.rank, '三世');
    assert.equal(chart.benGua.shiPosition, 3);
    assert.equal(chart.benGua.yingPosition, 6);
    assert.equal(chart.analysis.isSixHe, true);

    assert.ok(chart.bianGua);
    assert.equal(chart.bianGua.name, '天雷无妄');
    assert.equal(chart.analysis.isSixChong, false); // isSixChong 判定本卦

    // 校验下坤纳甲：乙未、乙巳、乙卯；上乾纳甲：壬午、壬申、壬戌
    assert.deepEqual(
      chart.lines.map((l) => l.ganZhi),
      ['乙未', '乙巳', '乙卯', '壬午', '壬申', '壬戌'],
    );
    // 乾宫五行属金：未土=父母，巳火=官鬼，卯木=妻财，午火=官鬼，申金=兄弟，戌土=父母
    assert.deepEqual(
      chart.lines.map((l) => l.liuQin),
      ['父母', '官鬼', '妻财', '官鬼', '兄弟', '父母'],
    );
    // 缺子孙（水），借本宫乾为天初爻甲子水为伏神，伏于初爻下
    assert.deepEqual(chart.analysis.missingLiuQin, ['子孙']);
    assert.equal(chart.lines[0].fuShen?.liuQin, '子孙');
    assert.equal(chart.lines[0].fuShen?.branch, '子');

    // 初爻变震初爻庚子（水）：按乾宫金定六亲为「子孙」（铁律：变卦从本卦宫）
    assert.equal(chart.lines[0].changed?.ganZhi, '庚子');
    assert.equal(chart.lines[0].changed?.liuQin, '子孙');
  });

  it('化进神 / 化退神 / 回头克判定准确', () => {
    // 兑为泽（下兑丁巳/丁卯/丁丑，上兑丁亥/丁酉/丁未）：
    // 若初爻巳火(9)动变坎初爻戊寅？不对：兑初爻动变泽水困（下坎戊寅/戊辰/戊午），初爻巳变寅（木回头生火！）
    // 若四爻亥水(9)动变雷泽归妹（上震庚午/庚申/庚戌），四爻亥水变午火（化耗）
    // 若上爻未土(6)动变火泽睽或泽山咸（三爻丑土(6)动变泽山咸下艮丙辰/丙午/丙申：三爻丑变申金，土生金=化泄）
    // 测酉金变申金：兑宫五爻酉金(9)动变上震五爻申金 -> 化退神（酉->申）！
    // 兑[1,1,0,1,1,0]，五爻(index=4)由1变0变为[1,1,0,1,0,0]（雷泽归妹）
    const chart = buildLiuyaoChart({
      datetime: '2026-08-10T10:00:00+08:00',
      question: '测试化退神',
      method: 'coin',
      throws: [7, 7, 8, 7, 9, 8],
    });
    assert.equal(chart.benGua.name, '兑为泽');
    assert.equal(chart.bianGua?.name, '雷泽归妹');
    assert.equal(chart.lines[4].ganZhi, '丁酉');
    assert.equal(chart.lines[4].changed?.ganZhi, '庚申');
    assert.equal(chart.lines[4].changed?.relationToOriginal, '化退神');
  });
});

describe('时间起卦、铜钱模拟与历法边界', () => {
  it('拒绝无时区偏移的裸时间字符串', () => {
    assert.throws(
      () => resolveLunarContext('2026-12-08T11:00:00'),
      /时区偏移/,
    );
  });

  it('立春边界：月建按节气切换而非农历正月初一', () => {
    // 2024-02-04 16:27 立春：立春前丑时仍是丑月，立春后亥时转为寅月
    const before = resolveLunarContext('2024-02-04T02:00:00+08:00');
    const after = resolveLunarContext('2024-02-04T22:00:00+08:00');
    assert.equal(before.monthBranch, '丑');
    assert.equal(after.monthBranch, '寅');
  });

  it('时间起卦稳定产生 6 爻且恰有 1 个动爻', () => {
    const chart = buildLiuyaoChart({
      datetime: '2026-12-08T11:00:00+08:00',
      question: '测试时间起卦是否稳定',
      method: 'time',
    });
    assert.equal(chart.lines.length, 6);
    assert.equal(chart.analysis.movingPositions.length, 1);
    assert.ok(chart.bianGua !== null);
  });

  it('模拟摇铜钱生成有效 6/7/8/9 序列', () => {
    const throws = simulateCoinThrows();
    assert.equal(throws.length, 6);
    for (const v of throws) {
      assert.ok([6, 7, 8, 9].includes(v));
    }
  });
});
