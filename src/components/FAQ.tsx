import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import faq from '../data/faq.json';
import { faqHasOwnPage, faqPath, type FaqEntry } from '../lib/faq';

export const FAQ_ENTRIES = faq as FaqEntry[];

/** One answer body, shared by the /faq list and the /faq/:id page. */
export function FaqAnswer({ item }: { item: FaqEntry }) {
  if (!item.summary) {
    return (
      <p className="mt-2 text-sm leading-relaxed text-content-secondary whitespace-pre-wrap">
        {item.a}
      </p>
    );
  }
  return (
    <div className="mt-2 space-y-3">
      <div className="text-sm font-semibold text-brand-burgundy bg-brand-gold-soft
                      px-3 py-2 rounded-lg">
        {item.summary}
      </div>
      <ul className="space-y-1.5 text-sm text-content-secondary list-disc pl-5">
        {(item.points ?? []).map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
      <details className="text-xs">
        <summary className="cursor-pointer text-content-muted hover:text-content-primary">
          查看完整說明
        </summary>
        <p className="mt-2 text-content-secondary whitespace-pre-wrap leading-relaxed">
          {item.detail}
        </p>
      </details>
    </div>
  );
}

/** Last-checked date and official sources, rendered only from data that exists. */
export function FaqProvenance({ item }: { item: FaqEntry }) {
  if (!item.updated_at && !item.sources?.length) return null;
  return (
    <div className="mt-3 space-y-1 text-xs text-content-muted">
      {item.updated_at && <p>最後核對：{item.updated_at}</p>}
      {item.sources?.length ? (
        <p>
          官方來源：
          {item.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && '、'}
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

export default function FAQ() {
  // Short answers are linked as /faq/#<id> (search, other pages); open that one on arrival.
  const { hash } = useLocation();
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    const el = id ? document.getElementById(id) : null;
    if (el instanceof HTMLDetailsElement) {
      el.open = true;
      el.scrollIntoView();
    }
  }, [hash]);

  return (
    <div className="space-y-3">
      {FAQ_ENTRIES.map((item) => (
        <details key={item.id} id={item.id} className="card group scroll-mt-20">
          <summary className="cursor-pointer font-medium text-content-primary group-open:text-brand-burgundy">
            {item.q}
          </summary>
          <FaqAnswer item={item} />
          <FaqProvenance item={item} />
          {faqHasOwnPage(item) && (
            <Link to={faqPath(item)} className="mt-3 inline-block text-xs">
              單獨開啟這一題
            </Link>
          )}
        </details>
      ))}
    </div>
  );
}
