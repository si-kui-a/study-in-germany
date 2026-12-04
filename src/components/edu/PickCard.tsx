/** One selectable card. Collapsed it shows only the title and a short line; `done` marks one the user already opened. */
export default function PickCard({ title, line, tag, on, done, onPick }: { title: string; line?: string; tag?: string; on: boolean; done?: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={`text-left rounded-lg border p-2.5 text-sm ${on ? 'border-content-primary bg-surface-hover' : 'border-border-subtle bg-surface-section'}`}
    >
      {tag && <span className="block text-xs text-content-muted">{tag}</span>}
      <span className="font-semibold text-content-primary">{title}</span>{done && !on && <span className="text-xs text-content-muted">　已看</span>}
      {line && <span className="block text-xs text-content-muted">{line}</span>}
    </button>
  );
}
