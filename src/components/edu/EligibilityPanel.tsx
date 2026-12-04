import { useState } from 'react';
import { AREAS, SUBJECTS, UNI_OPTIONS, assess, parseGrade, scoreCheck, type Area, type ExamEra, type Origin, type Scores, type UniStatus, type Verdict } from '../../lib/admission';
import PickCard from './PickCard';

const VERDICT_LABEL: Record<Verdict, string> = {
  direct: '可直接申請',
  conditional: '有條件可申請',
  bridge: '需先補學歷',
  master: '可申請碩士',
};

/** Optional conditions for a Taiwan origin; the verdict below them re-computes with every pick. Mount with key=origin so a new origin starts clean. */
export default function EligibilityPanel({ origin }: { origin: Origin }) {
  const [area, setArea] = useState<Area>('stem');
  const [era, setEra] = useState<ExamEra>('from2022');
  const [uni, setUni] = useState<UniStatus>('none');
  const [gsat, setGsat] = useState(false);
  const [fsp, setFsp] = useState(false);
  const [grades, setGrades] = useState<Record<string, string>>({});
  const scores: Scores = Object.fromEntries(SUBJECTS.map((x) => [x.id, parseGrade(grades[x.id] ?? '')]).filter(([, v]) => v !== undefined));
  // 就讀中 has no 'none' option, so a stale 'none' reads as 就讀中.
  const uniEff: UniStatus = origin === 'bachelor-ongoing' && uni === 'none' ? 'ongoing' : uni;
  const v = assess({ origin, area, era, uni: uniEff, gsat, fsp });
  const hs = origin === 'senior-high' || origin === 'vocational';

  return (
    <div className="space-y-3">
      {origin !== 'bachelor-done' && (
        <>
          <fieldset className="space-y-1.5">
            <legend className="label">預科 Studienkolleg 結業並通過 Feststellungsprüfung 了嗎</legend>
            <div className="grid grid-cols-2 gap-2">
              <PickCard title="還沒有" on={!fsp} onPick={() => setFsp(false)} />
              <PickCard title="已通過" on={fsp} onPick={() => setFsp(true)} />
            </div>
          </fieldset>
          <fieldset className="space-y-1.5">
            <legend className="label">台灣四年制大學入讀狀況</legend>
            <div className="grid sm:grid-cols-3 gap-2">
              {UNI_OPTIONS.filter((u) => origin !== 'bachelor-ongoing' || u.id !== 'none').map((u) => (
                <PickCard key={u.id} title={u.label} on={uniEff === u.id} onPick={() => setUni(u.id)} />
              ))}
            </div>
          </fieldset>
        </>
      )}
      {hs && (
        <fieldset className="space-y-1.5">
          <legend className="label">是否考過學測</legend>
          <div className="grid grid-cols-2 gap-2">
            <PickCard title="沒有" on={!gsat} onPick={() => setGsat(false)} />
            <PickCard title="有" on={gsat} onPick={() => setGsat(true)} />
          </div>
        </fieldset>
      )}
      {hs && gsat && (
        <fieldset className="space-y-1.5">
          <legend className="label">學測各科級分（0–15，沒考的科目留空）</legend>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SUBJECTS.map((x) => (
              <label key={x.id} className="text-sm text-content-secondary">
                {x.label}
                <input className="input mt-1 w-full" inputMode="numeric" value={grades[x.id] ?? ''} onChange={(e) => setGrades({ ...grades, [x.id]: e.target.value })} />
              </label>
            ))}
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-content-muted leading-relaxed" aria-live="polite">
            {scoreCheck(scores, area, era).map((l) => <li key={l}>{l}</li>)}
          </ul>
        </fieldset>
      )}
      {origin === 'senior-high' && (
        <>
          <fieldset className="space-y-1.5">
            <legend className="label">學測年度（有考或打算補考時看）</legend>
            <div className="grid grid-cols-2 gap-2">
              <PickCard title="2022 年起" on={era === 'from2022'} onPick={() => setEra('from2022')} />
              <PickCard title="2021 年（含）以前" on={era === 'upto2021'} onPick={() => setEra('upto2021')} />
            </div>
          </fieldset>
          <fieldset className="space-y-1.5">
            <legend className="label">想申請的領域</legend>
            <div className="grid sm:grid-cols-3 gap-2">
              {AREAS.map((a) => (
                <PickCard key={a.id} title={a.label} line={a.subjects} on={area === a.id} onPick={() => setArea(a.id)} />
              ))}
            </div>
          </fieldset>
        </>
      )}
      <div className="border border-border-subtle rounded-lg p-4 bg-surface-section space-y-2" aria-live="polite">
        <div className="text-xs text-content-muted">{VERDICT_LABEL[v.verdict]}</div>
        <div className="text-base font-semibold text-content-primary">{v.headline}</div>
        <ol className="list-decimal pl-5 space-y-1 text-sm text-content-secondary leading-relaxed">
          {v.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <ul className="list-disc pl-5 space-y-1 text-xs text-content-muted leading-relaxed pt-1 border-t border-border-subtle">
          {v.caveats.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </div>
    </div>
  );
}
