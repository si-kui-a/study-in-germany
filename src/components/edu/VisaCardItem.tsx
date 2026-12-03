import { useState } from 'react';
import { IconBookmark, IconBookmarkFilled } from '@tabler/icons-react';
import type { ConfidenceEntry, VisaCard } from '../../data/edu/visaCards';
import { ConfidenceBadge, SummaryConfidenceBadge } from './ConfidenceBadge';
import FinanceEstimator from './FinanceEstimator';
import { Icon, IconText } from '../Icon';

/**
 * Phase BS：財力估算小工具嵌入範圍——依親/Bürgergeld 替代驗證類卡片
 * （04 配偶/同性伴侶、05 依附未成年德籍子女、06 未成年子女依親父母）。
 * Phase BT.a：擴及卡03（結婚/同性伴侶登記簽證），原文件同樣用
 * Bürgergeld 估算，Phase BS 曾明確排除、本輪依 Lily 指示納入，沿用
 * 同一份共用元件與計算邏輯，未重寫。
 */
const FINANCE_ESTIMATOR_CARD_IDS = new Set(['visa-03', 'visa-04', 'visa-05', 'visa-06']);

/** 沿用 ImmigrationGuide.tsx GuideBlockView 的 **bold** 行內解析邏輯 */
function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-content-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function FinanceEntry({ entry }: { entry: ConfidenceEntry }) {
  return (
    <div className="space-y-1.5 border border-border-subtle rounded-lg p-2.5">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <p className="text-sm text-content-primary leading-relaxed flex-1 min-w-0">
          {renderInline(entry.summary)}
        </p>
        <ConfidenceBadge confidence={entry.confidence} />
      </div>
      {entry.quote && (
        <p className="text-xs text-content-secondary italic pl-3 py-0.5
                     border-l-2 border-brand-gold/50 leading-relaxed">
          {renderInline(entry.quote)}
        </p>
      )}
      {entry.sources && entry.sources.length > 0 && (
        <ul className="space-y-0.5">
          {entry.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer"
                 className="text-xs text-brand-burgundy no-underline hover:text-brand-burgundy-hover">
                {s.label} <Icon name="external" className="ml-0.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-semibold text-content-muted uppercase tracking-wider mb-1">
        {label}
      </div>
      {children}
    </div>
  );
}

export default function VisaCardItem({
  card,
  bookmarked,
  busy,
  onToggleBookmark,
  recommended = false,
  initialOpen = false,
}: {
  card: VisaCard;
  bookmarked: boolean;
  busy: boolean;
  onToggleBookmark: () => void;
  /** Phase BT.b：簽證配對問卷的推薦標記，僅加徽章，不改變卡片內容/排序邏輯 */
  recommended?: boolean;
  /** Phase BT.b：由問卷結果導向時自動展開推薦卡片，其餘卡片行為不受影響 */
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);

  return (
    <div
      id={`visa-card-${card.id}`}
      className={`border rounded-lg p-3 ${
        recommended ? 'border-brand-gold ring-1 ring-brand-gold' : 'border-border-subtle'
      }`}
    >
      {/* Phase BR：標題列不再是展開觸發器（觸發器移至底部文字連結，
          比照 WorkflowCard.tsx 的收合互動視覺樣式，見 BR.a），
          僅保留卡片編號/標題/卡09 註記 + 收藏按鈕 */}
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0 flex items-center gap-2">
          <span className="shrink-0 text-xs font-mono text-content-muted">
            {card.number}
          </span>
          <span className="text-sm font-semibold text-content-primary truncate">
            {card.title}
          </span>
          {recommended && (
            <span className="shrink-0 text-xs px-1.5 py-0.5 rounded
                             bg-brand-gold text-white font-medium">
              推薦
            </span>
          )}
          {card.notUpdatedThisRound && (
            <span className="shrink-0 text-xs px-1.5 py-0.5 rounded
                             bg-surface-hover text-content-muted">
              本次未更新
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleBookmark}
          disabled={busy}
          title={bookmarked ? '取消收藏' : '收藏'}
          className="shrink-0 p-3 -m-2 text-brand-gold-hover hover:text-brand-gold-hover
                     disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {bookmarked ? (
            <IconBookmarkFilled className="w-5 h-5" />
          ) : (
            <IconBookmark className="w-5 h-5" stroke={1.5} />
          )}
        </button>
      </div>

      {/* Phase BQ：摘要層——結論先行＋條列關鍵資訊＋財力精簡一行，
          比照 AU.a 資源卡片 summary/points 三層格式（PAT-152），
          收合狀態即可讀，展開才顯示完整說明（BQ.a/b） */}
      <div className="mt-2 space-y-1.5">
        <p className="text-sm text-content-primary leading-snug">{card.conclusion}</p>
        <div className="flex items-start gap-1.5 flex-wrap">
          <span className="text-xs text-content-secondary leading-snug">
            財力：{card.financeSummary.text}
          </span>
          <SummaryConfidenceBadge confidence={card.financeSummary.confidence} />
        </div>
        <ul className="space-y-0.5 pl-4 list-disc text-xs text-content-secondary marker:text-content-muted">
          {card.summaryPoints.map((p, i) => (
            <li key={i} className="leading-snug"><IconText>{p}</IconText></li>
          ))}
        </ul>
      </div>

      {/* Phase BR.a：收合觸發改為底部文字連結＋chevron，沿用
          WorkflowCard.tsx CTA 視覺樣式（底部連結、text-brand-burgundy、
          border-t 分隔線）；文案改「查看詳細條件」（非「查看詳細流程」，
          14 卡無先後順序，避免「流程」用語誤導 BR.a）。僅借用互動樣式，
          不套用 STEP 編號/必做標籤/完成後核取清單/標記完成按鈕等
          綁定「有序步驟」語意的元素——與 BP.a 排除 WorkflowCard 整體
          架構的理由一致，本次不推翻該決策 */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex items-center justify-between mt-2 pt-2 min-h-11 border-t border-border-subtle
                   text-sm text-brand-burgundy hover:text-brand-burgundy-hover transition-colors"
      >
        <span>{open ? '收起詳細' : '查看詳細條件'}</span>
        <span aria-hidden className={`transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          <Field label="適用對象">
            <p className="text-sm text-content-primary leading-relaxed">{card.eligibility}</p>
          </Field>

          <Field label="年齡限制">
            <p className="text-sm text-content-primary leading-relaxed">{card.ageLimit}</p>
            {card.ageLimitNote && (
              <div className="mt-1.5">
                <FinanceEntry entry={card.ageLimitNote} />
              </div>
            )}
          </Field>

          <Field label="財力/薪資">
            <div className="space-y-2">
              {card.finance.map((entry, i) => (
                <FinanceEntry key={i} entry={entry} />
              ))}
            </div>
            {/* Phase BS：財力估算小工具，僅卡04/05/06（依親/Bürgergeld
                替代驗證類）嵌入，指令書明確排除卡03，範圍界線見報告 */}
            {FINANCE_ESTIMATOR_CARD_IDS.has(card.id) && (
              <div className="mt-2">
                <FinanceEstimator />
              </div>
            )}
          </Field>

          <Field label="工作權限">
            <p className="text-sm text-content-primary leading-relaxed">{card.workRights}</p>
          </Field>

          {card.degreeRecognition && (
            <Field label="學歷承認">
              <p className="text-sm text-content-primary leading-relaxed">{card.degreeRecognition}</p>
            </Field>
          )}

          {card.otherRequirements && (
            <Field label="其他必要條件">
              <p className="text-sm text-content-primary leading-relaxed">{card.otherRequirements}</p>
            </Field>
          )}

          <Field label="審核天數">
            <p className="text-sm text-content-primary leading-relaxed">{card.processingDays}</p>
          </Field>

          <Field label="簽證費">
            <p className="text-sm text-content-primary leading-relaxed">{card.fee}</p>
          </Field>

          <Field label="常見錯誤">
            <ul className="space-y-1 list-disc list-inside">
              {card.commonMistakes.map((m, i) => (
                <li key={i} className="text-sm text-state-danger leading-relaxed">
                  {m}
                </li>
              ))}
            </ul>
          </Field>

          <Field label="資料來源">
            <ul className="space-y-1">
              {card.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer"
                     className="text-sm text-brand-burgundy no-underline hover:text-brand-burgundy-hover">
                    {s.label} <Icon name="external" className="ml-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </Field>

          <div className="pt-2 border-t border-border-subtle text-xs text-content-muted">
            官網更新：{card.officialUpdated}｜<IconText>{card.sourceNote}</IconText>｜本卡查證於 {card.verifiedAt}
          </div>
        </div>
      )}
    </div>
  );
}
