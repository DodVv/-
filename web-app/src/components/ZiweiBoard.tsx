import { Compass, Layers } from 'lucide-react';
import {
  BRANCHES,
  STEMS,
  TRADITIONAL_GRID_POS,
  getSanFangSiZheng,
} from '../data/presets';
import type { ChartAnalysis, DaXian, Palace, Star, ZiweiChart } from '../types/chart';

interface ZiweiBoardProps {
  chart: ZiweiChart;
  analysis: ChartAnalysis;
  selectedBranch: number;
  onSelectBranch: (branch: number) => void;
  activeDaXian: DaXian | null;
  onSelectDaXian: (dx: DaXian) => void;
}

const SIHUA_CLASS: Record<string, string> = {
  禄: 'sihua-lu',
  权: 'sihua-quan',
  科: 'sihua-ke',
  忌: 'sihua-ji',
};

function StarPill({ star, daXianBadge }: { star: Star; daXianBadge?: string }) {
  const isMajor = star.type === 'major';
  const isSha = star.type === 'sha';
  const isLucky = star.type === 'lucky';

  return (
    <span
      className={`star-pill ${isMajor ? 'major' : ''} ${isSha ? 'sha' : ''} ${isLucky ? 'lucky' : ''}`}
      title={`${star.name}${star.brightnessRaw ? ` (${star.brightnessRaw})` : ''}${star.siHua ? ` · 生年化${star.siHua}` : ''}${daXianBadge ? ` · 大限化${daXianBadge}` : ''}`}
    >
      <span className="star-name">{star.name}</span>
      {star.brightnessRaw && <span className="star-bright">{star.brightnessRaw}</span>}
      {star.siHua && <span className={`sihua-tag ${SIHUA_CLASS[star.siHua] ?? ''}`}>{star.siHua}</span>}
      {daXianBadge && (
        <span className={`sihua-tag daxian-sihua ${SIHUA_CLASS[daXianBadge] ?? ''}`}>
          限{daXianBadge}
        </span>
      )}
    </span>
  );
}

export function ZiweiBoard({
  chart,
  analysis,
  selectedBranch,
  onSelectBranch,
  activeDaXian,
  onSelectDaXian,
}: ZiweiBoardProps) {
  const sanFang = getSanFangSiZheng(selectedBranch);
  const palaceByBranch = new Map<number, Palace>(chart.palaces.map((p) => [p.branch, p]));

  const daXianSiHuaByStar = new Map<string, string>();
  if (activeDaXian?.siHua) {
    daXianSiHuaByStar.set(activeDaXian.siHua.lu, '禄');
    daXianSiHuaByStar.set(activeDaXian.siHua.quan, '权');
    daXianSiHuaByStar.set(activeDaXian.siHua.ke, '科');
    daXianSiHuaByStar.set(activeDaXian.siHua.ji, '忌');
  }

  const orderedPalaces = [...chart.palaces].sort((a, b) => a.branch - b.branch);
  const b = chart.birthInfo;
  const l = chart.lunarInfo;

  return (
    <section className="panel board-panel">
      <div className="panel-header">
        <div className="panel-title">
          <Compass size={18} />
          <h2>紫微斗数十二宫命盘</h2>
        </div>
        <div className="board-legend">
          <span className="legend-dot self">本宫</span>
          <span className="legend-dot opp">对宫</span>
          <span className="legend-dot triad">三合</span>
        </div>
      </div>

      {/* 大限快速切换条 */}
      <div className="daxian-strip" aria-label="大限时间轴">
        <span className="strip-label">
          <Layers size={14} /> 大限切换：
        </span>
        <div className="daxian-chips">
          {chart.daXians.map((dx) => {
            const isSelected = activeDaXian?.palaceBranch === dx.palaceBranch;
            const isCurrent = analysis.currentDaXian?.palaceBranch === dx.palaceBranch;
            return (
              <button
                key={`${dx.palaceBranch}-${dx.startAge}`}
                type="button"
                className={`daxian-chip ${isSelected ? 'active' : ''} ${isCurrent ? 'current' : ''}`}
                onClick={() => {
                  onSelectDaXian(dx);
                  onSelectBranch(dx.palaceBranch);
                }}
              >
                <span>{dx.startAge}–{dx.endAge}岁</span>
                <small>{dx.palaceName}</small>
                {isCurrent && <em>今</em>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 桌面端 4x4 传统方盘 + 移动端自动流式宫格 */}
      <div className="ziwei-grid">
        {/* 中宫总览区（桌面端占中间 2x2） */}
        <div className="center-palace">
          <div className="center-top">
            <div>
              <div className="center-name">
                {b.name ? b.name : '未命名命盘'}
                <span className="center-badge">{chart.yinYangGender ?? (b.gender === 'male' ? '男' : '女')}</span>
                <span className="center-badge ju">{chart.wuxingJuName}</span>
              </div>
              <div className="center-sub">
                公历 {b.year}-{String(b.month).padStart(2, '0')}-{String(b.day).padStart(2, '0')} {BRANCHES[b.hour]}时
                {b.city ? ` · ${b.city}` : ''}
              </div>
              <div className="center-sub">
                农历 {l.lunarYear}年{l.isLeapMonth ? '闰' : ''}{Math.abs(l.lunarMonth)}月{l.lunarDay}日
                {l.fourPillars ? ` · 八字 ${l.fourPillars.join(' ')}` : ''}
              </div>
            </div>
          </div>

          <div className="center-facts">
            <div className="fact-item">
              <span>命宫</span>
              <strong>{BRANCHES[chart.mingGongBranch]}宫</strong>
            </div>
            <div className="fact-item">
              <span>身宫</span>
              <strong>{BRANCHES[chart.shenGongBranch]}宫</strong>
            </div>
            <div className="fact-item">
              <span>命主 / 身主</span>
              <strong>{chart.mingZhu ?? '—'} / {chart.shenZhu ?? '—'}</strong>
            </div>
            <div className="fact-item">
              <span>参考虚岁</span>
              <strong>{analysis.currentAge} 岁</strong>
            </div>
          </div>

          {activeDaXian && (
            <div className="center-daxian-box">
              <div>
                <strong>选中大限：</strong>
                {activeDaXian.startAge}–{activeDaXian.endAge} 岁 · {activeDaXian.palaceName}（{BRANCHES[activeDaXian.palaceBranch]}宫）
              </div>
              {activeDaXian.siHua && (
                <div className="daxian-sihua-line">
                  <span>{activeDaXian.siHua.stemName}干四化：</span>
                  <span className="sihua-tag sihua-lu">禄 {activeDaXian.siHua.lu}</span>
                  <span className="sihua-tag sihua-quan">权 {activeDaXian.siHua.quan}</span>
                  <span className="sihua-tag sihua-ke">科 {activeDaXian.siHua.ke}</span>
                  <span className="sihua-tag sihua-ji">忌 {activeDaXian.siHua.ji}</span>
                </div>
              )}
            </div>
          )}

          <div className="center-sanfang-hint">
            当前聚焦：<strong>{palaceByBranch.get(selectedBranch)?.name ?? ''}（{BRANCHES[selectedBranch]}宫）</strong>
            <span> · 对宫 {BRANCHES[sanFang.opposite]} · 三合 {BRANCHES[sanFang.triads[0]]}/{BRANCHES[sanFang.triads[1]]}</span>
          </div>
        </div>

        {orderedPalaces.map((palace) => {
          const pos = TRADITIONAL_GRID_POS[palace.branch];
          const isSelected = palace.branch === selectedBranch;
          const isOpposite = palace.branch === sanFang.opposite;
          const isTriad = palace.branch === sanFang.triads[0] || palace.branch === sanFang.triads[1];
          const isSelectedDaXian = activeDaXian?.palaceBranch === palace.branch;

          const majorStars = palace.stars.filter((s) => s.type === 'major');
          const otherStars = palace.stars.filter((s) => s.type !== 'major');

          const relationClass = isSelected
            ? 'rel-self'
            : isOpposite
              ? 'rel-opp'
              : isTriad
                ? 'rel-triad'
                : '';

          return (
            <button
              key={palace.branch}
              type="button"
              className={`palace-cell ${relationClass} ${palace.isMingGong ? 'is-ming' : ''}`}
              style={{
                gridRow: pos?.row,
                gridColumn: pos?.col,
              }}
              onClick={() => onSelectBranch(palace.branch)}
            >
              <div className="palace-head">
                <div className="palace-title-group">
                  <span className="palace-ganzhi">
                    {STEMS[palace.stem] ?? ''}
                    {BRANCHES[palace.branch]}
                  </span>
                  <strong className="palace-name">{palace.name}</strong>
                </div>
                <div className="palace-badges">
                  {palace.isMingGong && <span className="p-badge ming">命</span>}
                  {palace.isShenGong && <span className="p-badge shen">身</span>}
                  {isSelectedDaXian && <span className="p-badge xian">限</span>}
                </div>
              </div>

              <div className="palace-stars-major">
                {majorStars.length > 0 ? (
                  majorStars.map((s) => (
                    <StarPill key={s.name} star={s} daXianBadge={daXianSiHuaByStar.get(s.name)} />
                  ))
                ) : (
                  <span className="empty-palace-hint">
                    空宫{palace.borrowedStars?.length ? `（借${palace.borrowedStars.join('、')}）` : ''}
                  </span>
                )}
              </div>

              <div className="palace-stars-minor">
                {otherStars.map((s) => (
                  <StarPill key={s.name} star={s} daXianBadge={daXianSiHuaByStar.get(s.name)} />
                ))}
              </div>

              <div className="palace-foot">
                <span>{palace.daXianAge ? `${palace.daXianAge[0]}–${palace.daXianAge[1]}岁` : ''}</span>
                {palace.selfSihua && palace.selfSihua.length > 0 && (
                  <span className="self-sihua">
                    自化{palace.selfSihua.map((x) => `${x.starName}${x.siHua}`).join(' ')}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
