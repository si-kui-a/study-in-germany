import { Link } from 'react-router-dom';
import { ALL_RECOMMENDATIONS } from '../lib/recommendationIndex';

/**
 * 合作揭露頁（2026-11-30）。目前有幾筆聯盟連結由資料即時算出，
 * 不在文案裡寫死數字。
 */
export default function Disclosure() {
  const affiliateCount = ALL_RECOMMENDATIONS.filter((r) => r.affiliate).length;

  return (
    <div className="max-w-2xl mx-auto py-12 space-y-6">
      <h1 className="text-2xl font-semibold text-content-primary">合作揭露</h1>
      <p className="text-sm text-content-secondary leading-relaxed">
        {affiliateCount === 0
          ? '目前資源庫沒有任何聯盟連結，所有連結都直接指向官方網站。'
          : `目前資源庫有 ${affiliateCount} 筆聯盟連結，卡片標題旁標示「聯盟連結」。`}
      </p>

      <section className="card space-y-2 text-sm text-content-secondary leading-relaxed">
        <h2 className="text-sm font-semibold text-content-primary">如果加入聯盟連結</h2>
        <ul className="list-disc pl-4 space-y-1">
          <li>透過標示的連結申辦，本站可能獲得推薦獎勵；你的費用不會因此增加。</li>
          <li>收錄與排序看的是對留學生是否實用，同類服務會並列，不因有無回饋而增減。</li>
          <li>每項都標「最後核對」月份；服務條件變動（例如停收新戶）會直接寫在項目上。</li>
          <li>本站不放廣告。</li>
        </ul>
      </section>

      <p className="text-xs text-content-muted">
        想支持本站，見 <Link to="/support/">支持本站</Link>。
      </p>
    </div>
  );
}
