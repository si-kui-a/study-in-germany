import { useState } from 'react';
import { CELL_LABEL, EVIDENCE, LEVEL_LABEL, MATRIX_ORIGINS, PROGRAMS, matrixCell, nextRoutes, routeById, type MatrixOrigin, type Program, type Route } from '../../lib/admissionRoutes';
import type { Origin } from '../../lib/admission';
import EligibilityPanel from './EligibilityPanel';
import PickCard from './PickCard';

/** Taiwan origins the rule engine (assess) understands; 二專 is treated like 五專, as the matrix already does. */
const TAIWAN_ORIGIN: Partial<Record<MatrixOrigin, Origin>> = {
  'senior-high': 'senior-high',
  vocational: 'vocational',
  'junior-college': 'junior-college',
  'junior-college-2': 'junior-college',
  'bachelor-ongoing': 'bachelor-ongoing',
  'bachelor-done': 'bachelor-done',
};

/** The personalised check applies to a Taiwan origin heading for a bachelor seat, or a finished bachelor heading for a master. */
export function panelOrigin(origin: MatrixOrigin | null, program: Program | null): Origin | undefined {
  const tw = origin ? TAIWAN_ORIGIN[origin] : undefined;
  if (!tw) return undefined;
  const ok = program === 'bachelor-uni' || program === 'bachelor-fh' || (program === 'master' && tw === 'bachelor-done');
  return ok ? tw : undefined;
}

/** Progress row: each stage lights up once picked, so the user sees how far along they are. */
function Progress({ stages }: { stages: [string, boolean][] }) {
  return (
    <ol className="flex flex-wrap gap-x-4 gap-y-1 list-none p-0 text-xs text-content-muted" aria-label="進度">
      {stages.map(([k, ok]) => (
        <li key={k} className={ok ? 'text-content-primary font-semibold' : ''}>{ok ? '●' : '○'} {k}</li>
      ))}
    </ol>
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
  // Routes the user has opened, marked 已看 and counted; cleared when the origin changes.
  const [seen, setSeen] = useState<string[]>([]);

  const cell = origin && program ? matrixCell(origin, program) : null;
  const twOrigin = panelOrigin(origin, program);
  const showPanel = !!twOrigin;
  const routeStep = showPanel ? 4 : 3;

  const pickRoute = (depth: number, id: string) => {
    setTrail((t) => (t[depth] === id ? t.slice(0, depth) : [...t.slice(0, depth), id]));
    setSeen((s) => (s.includes(id) ? s : [...s, id]));
  };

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
      <Progress stages={[['出身', !!origin], ['學程', !!program], ...(showPanel ? [['條件', true] as [string, boolean]] : []), ['路線', trail.length > 0]]} />
      <fieldset className="space-y-1.5">
        <legend className="label">第 1 步　你的出身</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MATRIX_ORIGINS.map((o) => (
            <PickCard key={o.id} title={o.label} line={o.hint} on={origin === o.id} onPick={() => { setOrigin(o.id); setProgram(null); setTrail([]); setSeen([]); }} />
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

      {cell && showPanel && twOrigin && (
        <section className="space-y-1.5">
          <h3 className="label">第 3 步　你的條件（選填，結論會跟著變）</h3>
          <EligibilityPanel key={twOrigin} origin={twOrigin} />
        </section>
      )}
      {cell && !showPanel && (
        <div className="border border-border-subtle rounded-lg p-4 bg-surface-section space-y-1" aria-live="polite">
          <p className="text-xs text-content-muted">{CELL_LABEL[cell.status]}</p>
          <p className="text-sm text-content-secondary leading-relaxed">{cell.text}</p>
        </div>
      )}

      {levels.map(({ cards, depth }) => {
        const picked = trail[depth];
        return (
          <fieldset key={depth} className="space-y-2">
            <legend className="label">{depth === 0 ? `第 ${routeStep} 步　可走的路線（點選看細節，已翻開 ${seen.length} 張）` : '接著可走或可疊加'}</legend>
            <div className="grid sm:grid-cols-3 gap-2">
              {cards.map((r) => (
                <PickCard key={r.id} title={r.name.split('（')[0]} line={r.who} tag={LEVEL_LABEL[r.level]} on={picked === r.id} done={seen.includes(r.id)} onPick={() => pickRoute(depth, r.id)} />
              ))}
            </div>
            {picked && <Detail r={routeById(picked)} />}
          </fieldset>
        );
      })}
    </div>
  );
}
