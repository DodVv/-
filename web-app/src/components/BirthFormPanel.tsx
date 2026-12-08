import { AlertTriangle, Calendar, MapPin, RotateCcw, Sparkles } from 'lucide-react';
import {
  BIRTH_DEMO_PRESETS,
  BRANCHES,
  CITY_PRESETS,
  LEAP_MONTH_OPTIONS,
  getDaysInMonth,
  type BirthFormValues,
} from '../data/presets';
import type { ChartMeta, Gender, LunarMonthPolicy } from '../types/chart';
import { GoogleMonthSelect, GoogleYearSelect } from './GoogleDropdown';

interface BirthFormPanelProps {
  values: BirthFormValues;
  onChange: (next: BirthFormValues) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
  meta: ChartMeta | null;
}

function digitsOnly(raw: string, maxLength: number): string {
  return raw.replace(/\D/g, '').slice(0, maxLength);
}

export function BirthFormPanel({
  values,
  onChange,
  onSubmit,
  loading,
  error,
  meta,
}: BirthFormPanelProps) {
  const update = <K extends keyof BirthFormValues>(key: K, val: BirthFormValues[K]) => {
    onChange({ ...values, [key]: val });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section className="panel form-panel">
      <div className="panel-header">
        <div className="panel-title">
          <Calendar size={18} />
          <h2>出生信息录入</h2>
        </div>
        <span className="panel-tag">真太阳时自动换算</span>
      </div>

      <div className="preset-row" aria-label="演示样例">
        {BIRTH_DEMO_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="preset-btn"
            title={preset.description}
            onClick={() => onChange({ ...preset.values })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="birth-form">
        <div className="field-row two-col">
          <label className="field">
            <span>姓名 / 备注（可选）</span>
            <input
              type="text"
              maxLength={40}
              placeholder="如：示例命盘"
              value={values.name}
              onChange={(e) => update('name', e.target.value)}
            />
          </label>

          <div className="field">
            <span>性别</span>
            <div className="segmented">
              {(['male', 'female'] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={values.gender === g ? 'active' : ''}
                  onClick={() => update('gender', g)}
                >
                  {g === 'male' ? '男' : '女'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="field-row three-col">
          <GoogleYearSelect
            label="公历年"
            value={values.year}
            onChange={(next) => update('year', next)}
          />
          <GoogleMonthSelect
            label="月"
            value={values.month}
            onChange={(next) => update('month', next)}
          />
          <label className="field">
            <span>日</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder={`1–${getDaysInMonth(Number(values.year), Number(values.month))}`}
              value={values.day}
              onChange={(e) => update('day', digitsOnly(e.target.value, 2))}
            />
          </label>
        </div>

        <div className="field-row time-row">
          <label className="field">
            <span>钟点（时）</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0–23"
              disabled={values.unknownTime}
              value={values.clockHour}
              onChange={(e) => update('clockHour', digitsOnly(e.target.value, 2))}
            />
          </label>
          <label className="field">
            <span>分</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0–59"
              disabled={values.unknownTime}
              value={values.clockMinute}
              onChange={(e) => update('clockMinute', digitsOnly(e.target.value, 2))}
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={values.unknownTime}
              onChange={(e) => update('unknownTime', e.target.checked)}
            />
            <span>时辰不详</span>
          </label>
        </div>

        <div className="field">
          <span className="field-label-icon">
            <MapPin size={14} /> 出生地与东经（用于真太阳时校正）
          </span>
          <div className="city-chips">
            {CITY_PRESETS.map((c) => {
              const selected = values.city === c.name && Number(values.longitude) === c.longitude;
              return (
                <button
                  key={c.name}
                  type="button"
                  className={`city-chip ${selected ? 'active' : ''}`}
                  onClick={() =>
                    onChange({
                      ...values,
                      city: c.name,
                      longitude: String(c.longitude),
                    })
                  }
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="field-row two-col">
            <label className="field">
              <span>城市名（支持模糊匹配）</span>
              <input
                type="text"
                maxLength={40}
                placeholder="如：杭州"
                value={values.city}
                onChange={(e) => update('city', e.target.value)}
              />
            </label>
            <label className="field">
              <span>经度（东经为正）</span>
              <input
                type="number"
                step="0.01"
                min={-180}
                max={180}
                placeholder="留空则按城市自动匹配"
                value={values.longitude}
                onChange={(e) => update('longitude', e.target.value)}
              />
            </label>
          </div>
        </div>

        <label className="field">
          <span>闰月口径</span>
          <select
            value={values.leapMonth}
            onChange={(e) => update('leapMonth', e.target.value as LunarMonthPolicy)}
          >
            {LEAP_MONTH_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <div className="alert error" role="alert">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            <Sparkles size={16} />
            <span>{loading ? '正在排盘...' : '开始排盘并保存'}</span>
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => onChange({ ...BIRTH_DEMO_PRESETS[0].values })}
            title="恢复默认示例"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </form>

      {meta && (
        <div className="meta-box">
          <div className="meta-title">本次排盘历法校正口径</div>
          <div className="meta-grid">
            <span>真太阳时：{meta.trueSolarUsed ? '已校正' : '未校正'}</span>
            <span>定局时辰：{BRANCHES[meta.branch] ?? '?'}时</span>
            <span>经度修正：{meta.longitudeCorrectionMinutes.toFixed(1)} 分</span>
            <span>均时差：{meta.equationOfTimeMinutes.toFixed(1)} 分</span>
            {meta.dayOffset !== 0 && (
              <span className="highlight-warn">排盘日偏移：{meta.dayOffset > 0 ? `+${meta.dayOffset}` : meta.dayOffset} 天</span>
            )}
          </div>
          {meta.warnings.length > 0 && (
            <ul className="meta-warnings">
              {meta.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
