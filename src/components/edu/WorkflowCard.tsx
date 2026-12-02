import { useState } from 'react';
import type { WorkflowStep } from '../../data/edu/workflow';
import PriorityBadge from './PriorityBadge';
import type { StepStatus } from '../../lib/workflowProgress';
import { Icon, IconText } from '../Icon';

interface Props {
  step: WorkflowStep;
  /** Phase AO：進度勾選狀態（PAT-136），選填——非作戰手冊主題頁的用途不需傳入 */
  status?: StepStatus;
  onMarkCompleted?: () => void;
  onMarkSkipped?: () => void;
  onClear?: () => void;
}

/**
 * DS v4.2 §八/§九/§十
 * 卡片 · 五區固定：STEP / Title / Meta / Outcome / CTA
 * CTA 為 Accordion trigger，展開 §十 四區塊：文件/流程/常見錯誤/官方資源
 * Phase AO：Outcome 與 CTA 之間新增進度勾選區（完成/跳過），選填 props，
 *   零狀態 tracking 的呼叫端不受影響（PAT-136）
 */
export default function WorkflowCard({ step, status, onMarkCompleted, onMarkSkipped, onClear }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <article
      className="card space-y-3"
      id={`step-${step.step}`}
    >
      {/* Header · STEP + Title + Priority */}
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-content-muted uppercase tracking-wider mb-1">
            STEP {String(step.step).padStart(2, '0')}
          </div>
          <h2 className="text-lg font-semibold text-content-primary leading-tight">
            {step.title_zh}
          </h2>
          {step.title_de && (
            <div className="text-sm text-content-secondary mt-0.5 italic">
              {step.title_de}
            </div>
          )}
        </div>
        <PriorityBadge priority={step.meta.priority} />
      </header>

      {/* Meta · location/timing/docs */}
      {(step.meta.location || step.meta.timing || step.meta.docs_count !== undefined) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-content-secondary">
          {step.meta.location && (
            <span><Icon name="pin" className="mr-1" />{step.meta.location}</span>
          )}
          {step.meta.timing && (
            <span><Icon name="clock" className="mr-1" />{step.meta.timing}</span>
          )}
          {step.meta.docs_count !== undefined && step.meta.docs_count > 0 && (
            <span><Icon name="file" className="mr-1" />{step.meta.docs_count} 項文件</span>
          )}
        </div>
      )}

      {(step.updated_at || (step.references && step.references.length > 0)) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-muted">
          {step.updated_at && (
            <span><Icon name="calendar" className="mr-1" />更新於 {step.updated_at}</span>
          )}
          {step.references && step.references.length > 0 && (
            <span><Icon name="link" className="mr-1" />{step.references.length} 來源</span>
          )}
        </div>
      )}

      {/* Outcome */}
      {step.outcome.length > 0 && (
        <div className="pt-2 space-y-1">
          <div className="text-xs text-content-muted">完成後：</div>
          <ul className="space-y-0.5">
            {step.outcome.map((o, i) => (
              <li key={i} className="text-sm text-content-primary flex items-start gap-2">
                <span className="text-brand-gold-hover mt-0.5"><Icon name="check" className="mr-1" /></span>
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Phase AO：進度勾選（PAT-136） */}
      {status !== undefined && (
        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => (status === 'completed' ? onClear?.() : onMarkCompleted?.())}
            className={`text-xs px-3 py-1.5 min-h-11 inline-flex items-center rounded-lg border transition-colors ${
              status === 'completed'
                ? 'bg-brand-burgundy text-white border-brand-burgundy'
                : 'border-border-subtle text-content-secondary hover:border-brand-gold'
            }`}
          >
            {status === 'completed' ? <><Icon name="check" className="mr-1" />已完成</> : '標記完成'}
          </button>
          {status !== 'completed' && (
            <button
              type="button"
              onClick={() => (status === 'skipped' ? onClear?.() : onMarkSkipped?.())}
              className={`text-xs px-3 py-1.5 min-h-11 inline-flex items-center rounded-lg border transition-colors ${
                status === 'skipped'
                  ? 'border-brand-gold text-brand-gold-hover'
                  : 'border-border-subtle text-content-muted hover:border-content-secondary'
              }`}
            >
              {status === 'skipped' ? '已跳過（點擊取消）' : '跳過此步'}
            </button>
          )}
        </div>
      )}

      {/* CTA · Accordion trigger */}
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={`step-${step.step}-detail`}
        className="w-full min-h-11 flex items-center justify-between pt-2 border-t border-border-subtle
                   text-sm text-brand-burgundy hover:text-brand-burgundy-hover
                   transition-colors"
      >
        <span>{open ? '收起詳細' : '查看詳細流程'}</span>
        <span aria-hidden className={`transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {/* Accordion content: always in the DOM (hidden while collapsed) so the
          prerendered HTML carries documents, mistakes and official sources for
          crawlers and AI answer engines; only visibility toggles. */}
      <div id={`step-${step.step}-detail`} hidden={!open} className="pt-3 space-y-4">
          {/* 準備文件 */}
          {step.detail.documents.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-content-primary mb-2">準備文件</h3>
              <ul className="space-y-1 pl-4 list-disc text-sm text-content-secondary">
                {step.detail.documents.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 辦理流程 */}
          {step.detail.procedure.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-content-primary mb-2">辦理流程</h3>
              <ol className="space-y-2 pl-5 list-decimal text-sm text-content-secondary marker:text-content-muted">
                {step.detail.procedure.map((p, i) => {
                  if (typeof p === 'string') {
                    return (
                      <li key={i} className="leading-relaxed"><IconText>{p}</IconText></li>
                    );
                  }
                  return (
                    <li key={i} className="leading-relaxed">
                      <div><IconText>{p.text}</IconText></div>
                      {p.items.length > 0 && (
                        <ul className="mt-1.5 pl-4 space-y-1 list-disc marker:text-content-muted">
                          {p.items.map((sub, j) => (
                            <li key={j} className="text-content-secondary">{sub}</li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {/* 常見錯誤 */}
          {step.detail.common_mistakes.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-content-primary mb-2">常見錯誤</h3>
              <ul className="space-y-1 pl-4 list-disc text-sm text-content-secondary">
                {step.detail.common_mistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 主要資料來源 */}
          {step.detail.official_sources && step.detail.official_sources.length > 0 && (
            <section className="pt-3 border-t border-border-subtle">
              <h3 className="text-sm font-semibold text-content-primary mb-2">
                主要資料來源
              </h3>
              <ul className="space-y-1">
                {step.detail.official_sources.map((s, i) => (
                  <li key={i}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-brand-burgundy no-underline
                                 hover:text-brand-burgundy-hover"
                    >
                      {s.name} <Icon name="external" className="ml-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
              {step.updated_at && (
                <div className="mt-3 pt-2 border-t border-border-subtle text-xs text-content-muted">
                  本步驟資訊最後審核於 {step.updated_at}
                </div>
              )}
            </section>
          )}
      </div>
    </article>
  );
}
