import type { PlanFact } from '../lib/recommendation';
import { isPlanFactStale, PLAN_FACT_STALE_DAYS } from '../lib/planFacts';

/**
 * Standard plan-and-price block: one plain table (item / figure / date and source),
 * same look on every category, no colour, no ranking. Stale figures are replaced
 * by a short notice so the page never shows an old price as current.
 */
export default function PlanFactsTable({ facts, now = new Date() }: { facts: PlanFact[]; now?: Date }) {
  if (facts.length === 0) return null;
  return (
    <div className="space-y-1">
      <table className="w-full text-xs border-collapse">
        <caption className="text-left font-semibold text-content-primary pb-1">
          方案與價格（公開標價，不含促銷）
        </caption>
        <thead className="sr-only">
          <tr><th>項目</th><th>內容</th><th>日期與來源</th></tr>
        </thead>
        <tbody>
          {facts.map((f, i) => {
            const stale = isPlanFactStale(f, now);
            return (
              <tr key={i} className="border-t border-border-subtle align-top">
                <th scope="row" className="text-left font-normal text-content-muted py-1 pr-3 whitespace-nowrap">
                  {f.label}
                </th>
                <td className="text-content-secondary py-1 pr-3 leading-relaxed">
                  {stale
                    ? `已超過 ${PLAN_FACT_STALE_DAYS} 天未複查，請至官網確認`
                    : `${f.price_kind === 'from' ? '起價 ' : ''}${f.value}`}
                </td>
                <td className="text-content-muted py-1 whitespace-nowrap">
                  {f.verified_at}{' '}
                  <a href={f.source_url} target="_blank" rel="noopener noreferrer" className="text-brand-burgundy">
                    {f.source_type === 'archive' ? '存檔' : '官網'}
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-content-muted">實際以官網為準，價格會變動。</p>
    </div>
  );
}
