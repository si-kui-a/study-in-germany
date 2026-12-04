import { useState } from 'react';
import { CELL_LABEL, EVIDENCE, LEVEL_LABEL, MATRIX_ORIGINS, PROGRAMS, matrixCell, nextRoutes, routeById, type MatrixOrigin, type Program, type Route } from '../../lib/admissionRoutes';

/** One selectable card. Collapsed it shows only the title and who it is for; the detail opens below the row. */
function PickCard({ title, line, tag, on, onPick }: { title: string; line?: string; tag?: string; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={`text-left rounded-lg border p-2.5 text-sm ${on ? 'border-content-primary bg-surface-hover' : 'border-border-subtle bg-surface-section'}`}
    >
      {tag && <span className="block text-xs text-content-muted">{tag}</span>}
      <span className="font-semibold text-content-primary">{title}</span>
      {line && <span className="block text-xs text-content-muted">{line}</span>}
    </button>
  );
}

export function Detail({ r }: { r: Route }) {
  const e = EVIDENCE[r.id];
  return (
    <div className="border border-border-subtle rounded-lg p-4 bg-surface-section space-y-2 text-sm">
      <p className="text-xs text-content-muted">{LEVEL_LABEL[r.level]}</p>
      <p className="font-semibold text-content-primary">{r.name}</p>
      <dl className="space-y-1 text-content-secondary leading-relaxed">
        <div><dt className="inline text-content-muted">適用　</dt><dd className="inline">{r.who}</dd></div>
        <div><dt className="inline text-content-muted">做法　</dt><dd className="inline">{r.how}</dd></div>
        {e && <div><dt className="inline text-content-muted">原理　</dt><dd className="inline">{e.logic}</dd></div>}
      </dl>
      {e && (
        <ul className="list-none p-0 space-y-0.5 text-xs text-content-secondary">
          {e.cases.map((c) => (
            <li key={c.url}>
              <span className="text-content-muted">案例　</span>
              <a href={c.url} target="_blank" rel="noopener noreferrer">{c.name}</a>：{c.note}
            </li>
          ))}
          {e.noCase && <li className="text-content-muted">未找到　{e.noCase}</li>}
        </ul>
      )}
      {r.open && <p className="text-xs text-content-muted pt-1 border-t border-border-subtle">未確定　{r.open}</p>}
    </div>
  );
}

/** Step cards: pick origin, then program, then routes; each picked route opens its detail and the routes that can follow it. */
export default function RouteExplorer() {
  const [origin, setOrigin] = useState<MatrixOrigin | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  // trail[i] is the route picked at depth i; picking at depth i drops everything deeper.
  const [trail, setTrail] = useState<string[]>([]);

  const cell = origin && program ? matrixCell(origin, program) : null;

  const pickRoute = (depth: number, id: string) => setTrail((t) => (t[depth] === id ? t.slice(0, depth) : [...t.slice(0, depth), id]));

  const levels: { cards: Route[]; depth: number }[] = [];
  if (cell) {
    levels.push({ cards: cell.routes.map(routeById), depth: 0 });
    for (let i = 0; i < trail.length; i++) {
      const next = nextRoutes(trail[i]).filter((r) => !trail.slice(0, i + 1).includes(r.id) || trail[i + 1] === r.id);
      if (next.length > 0) levels.push({ cards: next, depth: i + 1 });
    }
  }

  return (
    <div className="space-y-4">
      <fieldset className="space-y-1.5">
        <legend className="label">第 1 步　你的出身</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MATRIX_ORIGINS.map((o) => (
            <PickCard key={o.id} title={o.label} line={o.hint} on={origin === o.id} onPick={() => { setOrigin(o.id); setProgram(null); setTrail([]); }} />
          ))}
        </div>
      </fieldset>

      {origin && (
        <fieldset className="space-y-1.5">
          <legend className="label">第 2 步　想讀的學程</legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PROGRAMS.map((p) => (
              <PickCard key={p.id} title={p.label} line={p.hint} on={program === p.id} onPick={() => { setProgram(p.id); setTrail([]); }} />
            ))}
          </div>
        </fieldset>
      )}

      {cell && (
        <div className="border border-border-subtle rounded-lg p-4 bg-surface-section space-y-1" aria-live="polite">
          <p className="text-xs text-content-muted">{CELL_LABEL[cell.status]}</p>
          <p className="text-sm text-content-secondary leading-relaxed">{cell.text}</p>
        </div>
      )}

      {levels.map(({ cards, depth }) => {
        const picked = trail[depth];
        return (
          <fieldset key={depth} className="space-y-2">
            <legend className="label">{depth === 0 ? '第 3 步　可走的路線（點選看細節）' : '接著可走或可疊加'}</legend>
            <div className="grid sm:grid-cols-3 gap-2">
              {cards.map((r) => (
                <PickCard key={r.id} title={r.name.split('（')[0]} line={r.who} tag={LEVEL_LABEL[r.level]} on={picked === r.id} onPick={() => pickRoute(depth, r.id)} />
              ))}
            </div>
            {picked && <Detail r={routeById(picked)} />}
          </fieldset>
        );
      })}
    </div>
  );
}
