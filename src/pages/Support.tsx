import { Link } from 'react-router-dom';
import { useRegisteredUserCount } from '../lib/useRegisteredUserCount';
import { daysSinceLaunch } from '../lib/siteStats';
import { DONATION_CHANNELS } from '../lib/support';
import { Icon } from '../components/Icon';

/**
 * 2026-11-30：舊占位文案頁改為真實捐款管道（資料在 src/data/support.json，
 * 沒有管道時誠實顯示尚未開放，不放假按鈕）。本站不放廣告；聯盟連結另見
 * /disclosure。Phase BK 的站台統計圖卡保留（PAT-172）。
 */
export default function Support() {
  const { count, loading } = useRegisteredUserCount();
  const days = daysSinceLaunch();

  return (
    <div className="max-w-2xl mx-auto py-12 space-y-6">
      <h1 className="text-2xl font-semibold text-content-primary">支持本站</h1>
      <p className="text-sm text-content-secondary leading-relaxed">
        本站免費、免註冊即可瀏覽，不放廣告。主機、網域與資料核對的成本由站長自付，
        如果這裡的內容幫上忙，可以用下列方式小額支持。
      </p>

      <section className="card space-y-2">
        <h2 className="text-sm font-semibold text-content-primary">捐款管道</h2>
        {DONATION_CHANNELS.length > 0 ? (
          <ul className="space-y-1.5 text-sm">
            {DONATION_CHANNELS.map((c) => (
              <li key={c.id}>
                <a href={c.url} target="_blank" rel="noopener noreferrer">{c.label} <Icon name="external" className="ml-0.5" /></a>
                {c.note && <span className="ml-2 text-xs text-content-muted">{c.note}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-content-muted">捐款管道尚未開放，開通後會列在這裡。</p>
        )}
      </section>

      <p className="text-xs text-content-muted leading-relaxed">
        資源庫裡部分項目未來可能是聯盟連結，規則見 <Link to="/disclosure/">合作揭露</Link>。
      </p>

      <div className="grid grid-cols-2 gap-3 pt-4 text-center">
        <div className="card">
          <div className="text-2xl font-semibold text-brand-burgundy">
            {loading ? '…' : count ?? '—'}
          </div>
          <div className="text-xs text-content-muted mt-1">目前已註冊人數</div>
        </div>
        <div className="card">
          <div className="text-2xl font-semibold text-brand-burgundy">{days}</div>
          <div className="text-xs text-content-muted mt-1">本站開站天數</div>
        </div>
      </div>
    </div>
  );
}
