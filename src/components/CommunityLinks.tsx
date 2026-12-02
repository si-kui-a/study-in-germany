import { Link } from 'react-router-dom';
import communityData from '../data/community-links.json';
import { ALL_RECOMMENDATIONS } from '../lib/recommendationIndex';
import { Icon } from './Icon';

/**
 * 佈告欄頂部的台灣／華人社群與官方窗口清單（2026-11-30 佈告欄降級）。
 * 只引用資源庫已核對過的項目 ID，網址與核對月份以資源庫為唯一來源；
 * 未核對的社群（例如 Facebook 社團）不直接寫進來。
 */
export default function CommunityLinks() {
  const byId = new Map(ALL_RECOMMENDATIONS.map((r) => [r.id, r]));
  const items = communityData.recommendation_ids.flatMap((id) => byId.get(id) ?? []);

  return (
    <section className="card space-y-2">
      <h2 className="text-sm font-semibold text-content-primary">台灣／華人社群與官方窗口</h2>
      <p className="text-xs text-content-muted leading-relaxed">
        本站貼文量還不多，找房、二手、問問題也可以到這些既有社群。
      </p>
      <ul className="space-y-1.5 text-sm">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-baseline gap-x-2">
            <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title} <Icon name="external" className="ml-0.5" /></a>
            <span className="text-xs text-content-muted">{item.summary}</span>
            {item.updated_at && (
              <span className="text-xs text-content-muted">· 最後核對 {item.updated_at}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-content-muted">
        知道其他活躍的台灣社群？到 <Link to="/recommendation/general/">資源 · 通用</Link> 推薦給我們。
      </p>
    </section>
  );
}
