import { Link, useParams } from 'react-router-dom';
import { chainGroup, CHAIN_GROUPS } from '../lib/chains';

export default function ChainPage() {
  const { slug } = useParams<{ slug: string }>();
  const g = chainGroup(slug);
  if (!g) {
    return (
      <div className="py-16 text-center text-content-secondary">
        找不到這個連鎖語校。<Link to="/schools/" className="ml-2">回語校列表</Link>
      </div>
    );
  }
  const website = g.branches.find((s) => s.website)?.website;
  return (
    <div className="space-y-6" id="main-content">
      <h1 className="text-2xl font-semibold">{g.zh} 德國各分校（{g.branches.length} 校區）</h1>
      <p className="text-sm text-content-secondary leading-relaxed">
        {g.zh} 在德國收錄 {g.branches.length} 個校區：{g.branches.map((s) => s.city).join('、')}。
        各校區的課程等級、價格與師資以各校官網為準；每個校區的地址與收生年齡只在官網有明列時才顯示，其餘標示查無。
        {website && <>品牌官網：<a href={website} rel="noopener noreferrer" target="_blank">{website}</a>。</>}
        選定學校後，申請簽證前請先讀<Link to="/faq/#language-visa-weekly-hours">語言簽證的每週時數說明</Link>。
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-content-muted border-b border-border-subtle">
            <th className="py-1 pr-3 font-medium">校區</th>
            <th className="py-1 pr-3 font-medium">等級</th>
            <th className="py-1 font-medium">官網核對</th>
          </tr>
        </thead>
        <tbody>
          {g.branches.map((s) => (
            <tr key={s.id} className="border-b border-border-subtle">
              <td className="py-1 pr-3"><Link to={`/schools/${s.id}/`}>{s.city}（{s.name_zh}）</Link></td>
              <td className="py-1 pr-3">{s.level}</td>
              <td className="py-1">{(s as { verified_at?: string }).verified_at ?? '尚未核對'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <nav aria-label="其他連鎖語校" className="pt-3 border-t border-border-subtle text-sm">
        <h2 className="text-xs font-medium text-content-muted mb-1">其他連鎖語校</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {CHAIN_GROUPS.filter((c) => c.slug !== g.slug).map((c) => (
            <li key={c.slug}><Link to={`/chains/${c.slug}/`}>{c.zh}</Link></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
