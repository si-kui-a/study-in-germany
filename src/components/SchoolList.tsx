import { Link } from 'react-router-dom';
import type { School } from '../lib/types';
import { CityIllustration } from '../assets/cities';
import { schoolTags } from '../lib/schoolTags';

interface Props {
  schools: School[];
}

export default function SchoolList({ schools }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {schools.map((s) => (
        <Link key={s.id} to={`/schools/${s.id}/`} className="card-interactive block no-underline">
          <div className="w-full h-24 mb-3 text-brand-burgundy overflow-hidden rounded-lg
                          bg-surface-hover flex items-center justify-center">
            <CityIllustration cityKey={s.city_key} className="w-full h-full opacity-70" />
          </div>
          <div className="text-sm text-content-muted mb-1">{s.city}</div>
          <div className="font-semibold text-content-primary">{s.name_zh}</div>
          <div className="text-xs text-content-secondary mt-0.5">{s.name_de}</div>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs text-content-secondary">
            {schoolTags(s as any).map((t) => (
              <span key={t.id} className="px-2 py-0.5 rounded border border-border-subtle">
                {t.label}
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="text-brand-gold-hover">{s.level}</span>
            <span className="text-content-muted">查看評價 →</span>
          </div>
          {/* Phase AS：資料查證/建立月份，PAT-148。types.ts 受保護，比照
              accommodation 既有 as any 慣例讀取未定義於 School 介面的欄位 */}
          {(s as any).updated_at && (
            <div className="mt-1 text-xs text-content-muted">
              更新於 {(s as any).updated_at}
            </div>
          )}
        </Link>
      ))}
    </div>
  );
}
