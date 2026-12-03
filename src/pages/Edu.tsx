import { Link } from 'react-router-dom';
import { EduTopicIcon } from '../assets/icons/edu';
import { getLocalPersonaStage, PERSONA_MODULE_MAP } from '../lib/onboarding';
import { visaWorkflow } from '../data/edu/visa';
import { arrivalWorkflow } from '../data/edu/arrival';
import { renewalWorkflow } from '../data/edu/renewal';
import { applicationWorkflow } from '../data/edu/application';
import { scholarshipWorkflow } from '../data/edu/scholarship';
import { policyWorkflow } from '../data/edu/policy';
import { exitWorkflow } from '../data/edu/exit';
import { VISA_SELECTOR_TITLE, VISA_SELECTOR_MODULE_SUBTITLE } from '../data/edu/visaCards';
import { Icon } from '../components/Icon';

/**
 * 「選擇簽證」為 14 張同等級並列比較卡，非步驟化流程，資料形狀與
 * WorkflowTopic（step-based）本質不同，故不強行套用該型別，僅在此模組
 * 列表沿用 {slug,title,subtitle} 三欄共同形狀（見 BP.a 決策）。
 */
const visaSelectorModule = {
  slug: 'visa-selector',
  title: VISA_SELECTOR_TITLE,
  subtitle: VISA_SELECTOR_MODULE_SUBTITLE,
};

const TOPICS: { slug: string; title: string; subtitle: string }[] = [
  visaSelectorModule,
  visaWorkflow,
  arrivalWorkflow,
  renewalWorkflow,
  applicationWorkflow,
  scholarshipWorkflow,
  policyWorkflow,
  exitWorkflow,
];

/**
 * DS v4.2 · Edu Hub
 * 從 Article Portal 改為 Workflow Portal。
 * 每卡顯示：Geometry SVG + Title + Subtitle
 * Phase AF：卡片密度優化，響應式雙態佈局，與 Home.tsx、Recommendation.tsx 共用
 *   同一套 class 組合邏輯（PAT-126）；step 數量不再於卡片上顯示，優先保留
 *   icon+title 之精簡度（進入各主題頁後仍可見完整 step 數量與流程總覽）
 * Phase AG：圖示與標題文字放大，消除卡片內部多餘留白（PAT-126 v2）
 * Phase AH：圖示改用 Tabler Icons（`EduTopicIcon` registry 內部改實作，
 *   本頁 import/呼叫方式不變，見 src/assets/icons/edu/index.tsx，PAT-122）
 * Phase AI：依新手導覽選擇的 persona_stage 突出對應主題卡（金色外框 +
 *   「為你推薦」標籤），視覺克制不做誇張特效（PAT-127）
 */
export default function Edu() {
  const localStage = getLocalPersonaStage();
  const recommendedSlug = localStage ? PERSONA_MODULE_MAP[localStage] : null;

  return (
    <div className="space-y-10">
      <section>
        <div className="text-xs text-content-muted uppercase tracking-wider mb-2">
          German Study Hub
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-content-primary">
          赴德指南
        </h1>
        <p className="text-sm text-content-secondary mt-3 max-w-2xl leading-relaxed">
          把德國留學所有行政程序拆解成可執行步驟。
          點入任一主題查看 workflow · 每一步告訴你要做什麼、需要什麼、去哪辦、完成後可以往下走哪。
        </p>
      </section>

      <section>
        <div className="flex flex-col gap-2 sm:grid sm:grid-cols-3 lg:grid-cols-4 sm:gap-3">
          {TOPICS.map((t) => (
            <Link
              key={t.slug}
              to={`/edu/${t.slug}/`}
              className={`relative flex items-center gap-3 p-3 rounded-lg border border-border-subtle
                         bg-surface-card hover:border-border-strong transition-all duration-150
                         no-underline
                         sm:flex-col sm:items-center sm:justify-center sm:text-center sm:gap-0
                         sm:p-3 sm:aspect-[3/2] sm:rounded-card sm:hover:-translate-y-0.5
                         ${t.slug === recommendedSlug ? 'ring-2 ring-brand-gold' : ''}`}
            >
              {t.slug === recommendedSlug && (
                <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10
                                 text-xs leading-none px-1.5 py-1 rounded
                                 bg-brand-gold text-white font-medium">
                  為你推薦
                </span>
              )}
              <div className="text-module-edu w-12 h-12 shrink-0 flex items-center justify-center
                              sm:w-16 sm:h-16 lg:w-20 lg:h-20 sm:mb-2">
                <EduTopicIcon slug={t.slug} className="w-full h-full" />
              </div>

              <div className="flex-1 min-w-0 sm:flex-none sm:w-full">
                <div className="text-sm font-semibold text-content-primary truncate
                                sm:text-base sm:whitespace-normal">
                  {t.title}
                </div>
                <div className="text-xs text-content-muted truncate sm:block sm:mt-0.5">
                  {t.subtitle}
                </div>
              </div>
            </Link>
          ))}
        </div>
        {/* Crawlable entry for the quiz; otherwise only reachable via navigate() (check-seo orphan). */}
        <p className="mt-4 text-sm text-content-secondary">
          不確定該辦哪種簽證？先做<Link to="/edu/visa-matcher/">簽證快速配對</Link>，比對自身條件與各類簽證的要求。
        </p>
        <p className="mt-2 text-sm text-content-secondary">
          申請學程？用<Link to="/edu/uni-assist-timeline/">uni-assist 時程試算</Link>從截止日反推送件日，或用<Link to="/edu/credit-converter/">學分換算</Link>把台灣學分粗估成 ECTS。
        </p>
      </section>

      <div className="pt-4 text-center">
        <Link
          to="/recommendation/"
          className="text-sm text-brand-burgundy hover:text-brand-burgundy-hover"
        >
          需要更多實用工具與推薦？前往資源 →
        </Link>
      </div>

      <div className="pt-8 border-t border-border-subtle">
        <p className="text-xs text-content-muted text-center">
          本站赴德指南內容最後審核於 2026-07-11 ·
          <br className="sm:hidden" />
          正式使用請至各官方連結查詢最新資訊
        </p>
      </div>

      <section className="card bg-brand-gold-soft border-brand-gold/30 max-w-3xl">
        <div className="text-sm font-medium text-content-primary mb-2">
          <Icon name="edit" className="mr-1" />貢獻你的經驗
        </div>
        <p className="text-sm text-content-secondary leading-relaxed">
          內容以官方公開資料為基礎，仍持續補充中。
          若你走過某段流程有實用細節，請於
          <Link to="/board/" className="mx-1">討論區</Link>
          留言分享，或直接開 GitHub issue。
        </p>
      </section>
    </div>
  );
}
