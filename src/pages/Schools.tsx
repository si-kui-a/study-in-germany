import { useMemo, useState } from 'react';
import SchoolList from '../components/SchoolList';
import SubmissionForm from '../components/SubmissionForm';
import UserSubmissionsList from '../components/UserSubmissionsList';
import schoolsData from '../data/schools.json';
import type { School } from '../lib/types';
import { filterTagIds, TAG_GROUP_LABEL, TAG_RULES, type TagGroup } from '../lib/schoolTags';
import { Icon } from '../components/Icon';
import { Link } from 'react-router-dom';
import { CITY_GROUPS } from '../lib/cities';

const schools = schoolsData as School[];
const schoolTagMap = new Map(schools.map((s) => [s.id, filterTagIds(s as any)]));
const tagCounts = new Map(
  TAG_RULES.map((r) => [r.id, schools.filter((s) => schoolTagMap.get(s.id)!.includes(r.id)).length]),
);
const tagGroups = (Object.keys(TAG_GROUP_LABEL) as TagGroup[]).map((g) => ({
  group: g,
  rules: TAG_RULES.filter((r) => r.group === g),
}));

type AccommodationFilter = 'all' | 'yes' | 'no';

const ROW_LABEL = 'text-xs text-content-muted w-16 shrink-0';
const accommodationCounts = {
  yes: schools.filter((s) => Boolean((s as any).accommodation)).length,
  no: schools.filter((s) => !(s as any).accommodation).length,
};

function FilterChip(props: { on: boolean; count: number; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      onClick={props.onClick}
      className={`text-xs px-2.5 py-1 min-h-11 inline-flex items-center rounded-lg border transition-colors
        ${props.on
          ? 'border-brand-burgundy text-brand-burgundy font-medium'
          : 'border-border-subtle text-content-secondary hover:border-brand-gold'}`}
    >
      {props.children}
      <span className="ml-1 text-content-muted">{props.count}</span>
    </button>
  );
}

export default function Schools() {
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [accommodationFilter, setAccommodationFilter] = useState<AccommodationFilter>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const toggleTag = (id: string) =>
    setSelectedTags((cur) => (cur.includes(id) ? cur.filter((t) => t !== id) : [...cur, id]));

  const hasFilter = cityFilter !== 'all' || accommodationFilter !== 'all' || selectedTags.length > 0;
  const clearAll = () => {
    setCityFilter('all');
    setAccommodationFilter('all');
    setSelectedTags([]);
  };

  const availableCities = useMemo(() => {
    const cities = Array.from(new Set(schools.map((s) => s.city)));
    return cities.sort((a, b) => a.localeCompare(b, 'zh-Hant'));
  }, []);

  const filtered = useMemo(() => {
    return schools.filter((s) => {
      if (cityFilter !== 'all' && s.city !== cityFilter) return false;
      const hasAccommodation = Boolean((s as any).accommodation);
      if (accommodationFilter === 'yes' && !hasAccommodation) return false;
      if (accommodationFilter === 'no' && hasAccommodation) return false;
      const own = schoolTagMap.get(s.id)!;
      return selectedTags.every((t) => own.includes(t));
    });
  }, [cityFilter, accommodationFilter, selectedTags]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-content-primary">語言學校</h1>
        <p className="mt-1 text-sm text-content-secondary">
          點進學校可查看學生評價；登入後即可發表自己的評價。
        </p>
      </div>

      {/* One filter panel: every row is "label + controls", all chips share one style.
          Selected chips from any row combine with AND, so results only ever shrink. */}
      <div className="card space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className={ROW_LABEL}>城市</span>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="城市"
            className="text-xs px-2.5 py-1 min-h-11 inline-flex items-center rounded-lg border border-border-subtle
                       bg-surface-canvas text-content-primary
                       focus:outline-none focus:border-brand-burgundy
                       hover:border-brand-gold transition-colors"
          >
            <option value="all">所有城市</option>
            {availableCities.map((city) => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={ROW_LABEL}>住宿</span>
          <FilterChip on={accommodationFilter === 'yes'} count={accommodationCounts.yes}
            onClick={() => setAccommodationFilter(accommodationFilter === 'yes' ? 'all' : 'yes')}>
            提供住宿
          </FilterChip>
          <FilterChip on={accommodationFilter === 'no'} count={accommodationCounts.no}
            onClick={() => setAccommodationFilter(accommodationFilter === 'no' ? 'all' : 'no')}>
            不提供住宿
          </FilterChip>
          {tagGroups.find((g) => g.group === 'housing')!.rules.map((r) => (
            <FilterChip key={r.id} on={selectedTags.includes(r.id)} count={tagCounts.get(r.id)!}
              onClick={() => toggleTag(r.id)}>
              {r.label}
            </FilterChip>
          ))}
        </div>

        {tagGroups.filter((g) => g.group !== 'housing').map(({ group, rules }) => (
          <div key={group} className="flex flex-wrap items-center gap-2">
            <span className={ROW_LABEL}>{TAG_GROUP_LABEL[group]}</span>
            {rules.map((r) => (
              <FilterChip key={r.id} on={selectedTags.includes(r.id)} count={tagCounts.get(r.id)!}
                onClick={() => toggleTag(r.id)}>
                {r.label}
              </FilterChip>
            ))}
          </div>
        ))}

        <div className="flex items-center justify-between pt-3 border-t border-border-subtle text-xs">
          <span className="text-content-muted">共 {filtered.length} 所</span>
          {hasFilter && (
            <button type="button" onClick={clearAll}
              className="text-brand-burgundy hover:text-brand-burgundy-hover">
              清除全部篩選
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card text-center text-content-muted py-8">
          沒有符合條件的學校，試試調整篩選條件。
        </div>
      ) : (
        <SchoolList schools={filtered} />
      )}

      <nav className="text-sm text-content-muted" aria-label="依城市瀏覽">
        依城市瀏覽：
        {CITY_GROUPS.map((g) => (
          <Link key={g.key} to={`/cities/${g.key}/`} className="mr-3">
            {g.zh}（{g.schools.length}）
          </Link>
        ))}
      </nav>

      {/* 提交新學校 · user_submissions form（PAT-67/68/69） */}
      <details className="text-sm">
        <summary className="cursor-pointer min-h-11 inline-flex items-center gap-1.5
                            text-brand-burgundy hover:text-brand-burgundy-hover">
          <span><Icon name="plus" className="mr-1" /></span>
          <span>提交新語校</span>
        </summary>
        <div className="pt-4 mt-3">
          <SubmissionForm
            submissionType="new_school"
            titlePlaceholder="學校中文名稱"
            contentPlaceholder="學校德文名稱、所在城市、官網、其他資訊"
          />
        </div>
      </details>

      <UserSubmissionsList
        submissionType="new_school"
        title="使用者建議的新學校"
        emptyMessage="還沒有使用者建議 · 你可以第一個提交"
      />
    </div>
  );
}
