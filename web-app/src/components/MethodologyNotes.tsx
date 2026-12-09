import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

export interface MethodologyNote {
  citationId: string;
  text: string;
  work: string;
  year: string;
  url: string;
  explain: string;
  context: string;
}

interface MethodologyNotesProps {
  notes?: MethodologyNote[];
}

/**
 * 结果页「方法论说明」折叠区。
 *
 * 这是整个产品里唯一展示经典原文的地方，三条纪律：
 *  1. 必须与 explain 成对出现——裸贴语录等于把经典当建议背书；
 *  2. 默认折叠，用户主动展开才看，避免喧宾夺主；
 *  3. 每条给出篇名、年份与原文链接，方便查证。
 */
export function MethodologyNotes({ notes }: MethodologyNotesProps) {
  const [open, setOpen] = useState(false);

  if (!notes || notes.length === 0) return null;

  return (
    <div className="methodology-box">
      <button
        type="button"
        className="methodology-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <BookOpen size={15} />
        <span>方法论说明</span>
        <small>{open ? '收起' : '为什么这样给建议'}</small>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <ul className="methodology-list">
          {notes.map((n) => (
            <li key={n.citationId}>
              <blockquote className="methodology-quote">
                {n.text}
                <cite>
                  《{n.work}》（{n.year}）
                </cite>
              </blockquote>
              <p className="methodology-explain">
                <strong>与本功能的关系：</strong>
                {n.explain}
              </p>
              <details className="methodology-context">
                <summary>展开上下文（避免断章取义）</summary>
                <p>{n.context}</p>
                <a href={n.url} target="_blank" rel="noreferrer noopener">
                  查看原文 ↗
                </a>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
