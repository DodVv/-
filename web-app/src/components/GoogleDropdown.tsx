import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

interface GoogleDropdownBaseProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
}

const YEARS = Array.from({ length: 201 }, (_, idx) => String(1900 + idx));
const MONTHS = Array.from({ length: 12 }, (_, idx) => String(idx + 1));

function useDismissPopover(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return containerRef;
}

/** 谷歌风格年份下拉选择器：支持滚动点选与快捷年份过滤，绝不强制回弹默认值。 */
export function GoogleYearSelect({ label, value, onChange }: GoogleDropdownBaseProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const containerRef = useDismissPopover(open, close);

  const filteredYears = useMemo(() => {
    const q = query.trim();
    if (!q) return YEARS;
    return YEARS.filter((y) => y.includes(q));
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      const activeEl = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
      activeEl?.scrollIntoView({ block: 'center' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleSelect = (y: string) => {
    onChange(y);
    setOpen(false);
  };

  return (
    <div className="field g-select-wrap" ref={containerRef}>
      <span>{label}</span>
      <button
        type="button"
        className={`g-select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={value ? 'g-select-value' : 'g-select-placeholder'}>
          {value ? `${value} 年` : '选择年份'}
        </span>
        <ChevronDown size={15} className={`g-select-arrow ${open ? 'rotated' : ''}`} />
      </button>

      {open && (
        <div className="g-popover g-year-popover" role="listbox" aria-label={label}>
          <div className="g-search-box">
            <Search size={13} />
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="输入年份定位，如 1995"
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredYears.length > 0) {
                  e.preventDefault();
                  handleSelect(filteredYears[0]);
                }
              }}
            />
          </div>

          <div className="g-year-list" ref={listRef}>
            {filteredYears.length > 0 ? (
              filteredYears.map((y) => {
                const selected = y === value;
                return (
                  <button
                    key={y}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-selected={selected}
                    className={`g-option ${selected ? 'selected' : ''}`}
                    onClick={() => handleSelect(y)}
                  >
                    <span>{y} 年</span>
                    {selected && <Check size={14} />}
                  </button>
                );
              })
            ) : (
              <div className="g-empty">仅支持 1900–2100 年</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** 谷歌风格月份下拉选择器：3×4 网格胶囊，点击即选。 */
export function GoogleMonthSelect({ label, value, onChange }: GoogleDropdownBaseProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const containerRef = useDismissPopover(open, close);

  return (
    <div className="field g-select-wrap" ref={containerRef}>
      <span>{label}</span>
      <button
        type="button"
        className={`g-select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={value ? 'g-select-value' : 'g-select-placeholder'}>
          {value ? `${value} 月` : '选择月份'}
        </span>
        <ChevronDown size={15} className={`g-select-arrow ${open ? 'rotated' : ''}`} />
      </button>

      {open && (
        <div className="g-popover g-month-popover" role="listbox" aria-label={label}>
          <div className="g-month-grid">
            {MONTHS.map((m) => {
              const selected = m === value;
              return (
                <button
                  key={m}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`g-month-item ${selected ? 'selected' : ''}`}
                  onClick={() => {
                    onChange(m);
                    setOpen(false);
                  }}
                >
                  {m}月
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
