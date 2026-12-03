import type { ReactNode } from 'react';

/** One toggle chip with a result count. Shared by the school and university filter bars. */
export default function FilterChip(props: {
  on: boolean;
  /** Omit when the result count is unknown (e.g. paginated lists). */
  count?: number;
  onClick: () => void;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      aria-label={props.ariaLabel}
      onClick={props.onClick}
      className={`text-xs px-2.5 py-1 min-h-11 inline-flex items-center rounded-lg border transition-colors
        ${props.on
          ? 'border-brand-burgundy text-brand-burgundy font-medium'
          : 'border-border-subtle text-content-secondary hover:border-brand-gold'}`}
    >
      {props.children}
      {props.count !== undefined && <span className="ml-1 text-content-muted">{props.count}</span>}
    </button>
  );
}
