import { Link, useParams } from 'react-router-dom';
import { cityFacts, cityGroup, CITY_GROUPS } from '../lib/cities';
import SchoolList from '../components/SchoolList';
import type { School } from '../lib/types';

export default function CityPage() {
  const { key } = useParams<{ key: string }>();
  const g = cityGroup(key);
  if (!g) {
    return (
      <div className="py-16 text-center text-content-secondary">
        找不到這個城市。<Link to="/schools/" className="ml-2">回語校列表</Link>
      </div>
    );
  }
  const f = cityFacts(g);
  const line = (label: string, n: string[]) => (n.length ? `${label}：${n.join('、')}` : `${label}：本站尚無有官網依據的學校`);
  return (
    <div className="space-y-6" id="main-content">
      <h1 className="text-2xl font-semibold">{g.zh}的德國語言學校（{g.schools.length} 所）</h1>
      <p className="text-sm text-content-secondary leading-relaxed">
        {g.city}目前收錄 {g.schools.length} 所語言學校。每校列出課程等級、住宿與考試標籤；
        地址與收生年齡只在官網有明列時才顯示，其餘標示查無。選定學校後，申請簽證前請先讀
        <Link to="/faq/#language-visa-weekly-hours">語言簽證的每週時數說明</Link>。
      </p>
      <ul className="text-sm text-content-secondary space-y-1">
        <li>{line('提供住宿安排', f.housing)}</li>
        <li>{line('列有考試或考場', f.exam)}</li>
        <li>{line('收青少年／兒童', f.youth)}</li>
      </ul>
      <SchoolList schools={g.schools as School[]} />
      <nav aria-label="其他城市" className="pt-3 border-t border-border-subtle text-sm">
        <h2 className="text-xs font-medium text-content-muted mb-1">其他城市</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {CITY_GROUPS.filter((c) => c.key !== g.key).map((c) => (
            <li key={c.key}><Link to={`/cities/${c.key}/`}>{c.zh}</Link></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
