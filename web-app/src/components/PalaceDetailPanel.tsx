import { useState } from 'react';
import { Award, BookMarked, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { BRANCHES, PATTERN_LEVEL_TEXT, STEMS, getSanFangSiZheng } from '../data/presets';
import type { ChartAnalysis, Pattern, ZiweiChart } from '../types/chart';

interface PalaceDetailPanelProps {
  chart: ZiweiChart;
  analysis: ChartAnalysis;
  selectedBranch: number;
  onSelectBranch: (branch: number) => void;
}

function PatternCard({ pattern }: { pattern: Pattern }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`pattern-card level-${pattern.level}`}>
      <button
        type="button"
        className="pattern-head"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <div className="pattern-title-wrap">
          <span className={`pattern-level level-${pattern.level}`}>
            {PATTERN_LEVEL_TEXT[pattern.level]}
          </span>
          <strong>{pattern.name}</strong>
          <small>{pattern.palaces.join(' · ')}</small>
        </div>
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>

      {expanded && (
        <div className="pattern-body">
          <p>{pattern.description}</p>
          {pattern.conditions && (
            <div className="pattern-conditions">
              <div>
                <strong>成立条件：</strong>
                {pattern.conditions.required.join('；')}
              </div>
              {pattern.conditions.bonus && pattern.conditions.bonus.length > 0 && (
                <div className="cond-bonus">
                  <strong>加分项：</strong>
                  {pattern.conditions.bonus.join('；')}
                </div>
              )}
              {pattern.conditions.breaking && pattern.conditions.breaking.length > 0 && (
                <div className="cond-break">
                  <strong>破格警示：</strong>
                  {pattern.conditions.breaking.join('；')}
                </div>
              )}
            </div>
          )}
          {pattern.source && (
            <div className="pattern-source">
              <BookMarked size={13} />
              <span>古籍出处：{pattern.source}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PalaceDetailPanel({
  chart,
  analysis,
  selectedBranch,
  onSelectBranch,
}: PalaceDetailPanelProps) {
  const palace = chart.palaces.find((p) => p.branch === selectedBranch) ?? chart.palaces[0];
  const sanFang = getSanFangSiZheng(palace.branch);
  const palaceByBranch = new Map(chart.palaces.map((p) => [p.branch, p]));

  return (
    <div className="detail-two-col">
      {/* 左：选中宫位与三方四正 */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Sparkles size={18} />
            <h2>
              单宫详情 · {palace.name}（{STEMS[palace.stem]}
              {BRANCHES[palace.branch]}宫）
            </h2>
          </div>
          {palace.daXianAge && (
            <span className="panel-tag">
              大限 {palace.daXianAge[0]}–{palace.daXianAge[1]} 岁
            </span>
          )}
        </div>

        <div className="sanfang-links">
          <span>三方四正联动：</span>
          {[
            { label: '对宫', b: sanFang.opposite },
            { label: '三合', b: sanFang.triads[0] },
            { label: '三合', b: sanFang.triads[1] },
          ].map((item) => {
            const target = palaceByBranch.get(item.b);
            return (
              <button
                key={item.b}
                type="button"
                className="link-chip"
                onClick={() => onSelectBranch(item.b)}
              >
                {item.label}：{target?.name ?? ''}({BRANCHES[item.b]})
              </button>
            );
          })}
        </div>

        {palace.isEmpty && (
          <div className="alert info">
            此宫无主星（空宫），按紫微借星规则参考对宫「{palace.borrowedFromName}」主星：
            <strong>{palace.borrowedStars?.join('、') || '对宫亦空'}</strong>
          </div>
        )}

        <div className="star-table">
          {palace.stars.map((s) => (
            <div key={s.name} className="star-row">
              <div className="star-row-name">
                <strong>{s.name}</strong>
                <span className="star-type-badge">
                  {s.type === 'major' ? '主星' : s.type === 'lucky' ? '吉星' : s.type === 'sha' ? '煞星' : '辅星'}
                </span>
              </div>
              <div className="star-row-tags">
                {s.brightnessRaw && <span className="tag-bright">{s.brightnessRaw}</span>}
                {s.siHua && <span className="tag-sihua">生年化{s.siHua}</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="sihua-summary-box">
          <div className="sub-label">生年四化分布</div>
          <div className="sihua-list">
            {analysis.siHua.map((item) => (
              <button
                key={`${item.palaceBranch}-${item.starName}-${item.siHua}`}
                type="button"
                className="sihua-chip"
                onClick={() => onSelectBranch(item.palaceBranch)}
              >
                {item.starName}化{item.siHua} → {item.palaceName}({BRANCHES[item.palaceBranch]})
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 右：确定性规则格局分析 */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Award size={18} />
            <h2>确定性格局分析（命中 {analysis.patterns.length} 项）</h2>
          </div>
          <span className="panel-tag">规则引擎直出</span>
        </div>

        <div className="ming-summary-box">
          <div>
            <strong>命宫特征（{analysis.mingSummary.nature}）：</strong>
            {analysis.mingSummary.stars.join('、') || '空宫借对宫'}
          </div>
          {analysis.mingSummary.keywords.length > 0 && (
            <div className="keyword-row">
              {analysis.mingSummary.keywords.map((kw) => (
                <span key={kw} className="kw-chip">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pattern-list">
          {analysis.patterns.length > 0 ? (
            analysis.patterns.map((p) => <PatternCard key={p.name} pattern={p} />)
          ) : (
            <div className="empty-state">本命盘未命中内置格局条目，可结合三方四正主星与四化进行解读。</div>
          )}
        </div>
      </section>
    </div>
  );
}
