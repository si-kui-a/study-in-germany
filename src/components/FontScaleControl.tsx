import { useEffect, useRef, useState } from 'react';
import {
  FONT_SCALE_DEFAULT, FONT_SCALE_MAX, FONT_SCALE_MIN, FONT_SCALE_STEP,
  applyFontScale, clampFontScale, readFontScale, saveFontScale,
} from '../lib/fontScale';

export default function FontScaleControl() {
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(FONT_SCALE_DEFAULT);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = readFontScale();
    setScale(saved);
    applyFontScale(saved);
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const change = (v: unknown) => {
    const next = clampFontScale(v);
    setScale(next);
    applyFontScale(next);
    saveFontScale(next);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label={`字級：${scale}%`}
        aria-expanded={open}
        title={`字級：${scale}%`}
        className="btn-ghost text-xs px-2.5 py-1.5"
      >
        <span aria-hidden="true">Aa</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-lg border border-border-subtle bg-surface-card p-3 shadow-lg z-50">
          <label htmlFor="font-scale" className="block text-sm text-content-primary mb-2">
            字級 {scale}%
          </label>
          <input
            id="font-scale"
            type="range"
            min={FONT_SCALE_MIN}
            max={FONT_SCALE_MAX}
            step={FONT_SCALE_STEP}
            value={scale}
            onChange={e => change(e.target.value)}
            className="w-full"
          />
          <button
            type="button"
            onClick={() => change(FONT_SCALE_DEFAULT)}
            className="btn-ghost text-xs px-2 py-1 mt-2"
          >
            還原預設
          </button>
        </div>
      )}
    </div>
  );
}
