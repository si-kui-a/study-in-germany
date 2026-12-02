import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import OfflineBanner from '../src/components/OfflineBanner';
import PrintHeader from '../src/components/PrintHeader';

// Regression: the prerender runs in Node, where navigator.onLine is undefined. The offline banner
// (and a build-time print timestamp) used to be written into all 90 static pages for crawlers.
describe('client-only state is absent from server-rendered HTML', () => {
  it('Node really has navigator without onLine (the condition that caused the bug)', () => {
    expect(typeof navigator).toBe('object');
    expect((navigator as { onLine?: boolean }).onLine).toBeUndefined();
  });

  it('offline banner renders nothing on the server', () => {
    expect(renderToString(createElement(OfflineBanner))).toBe('');
  });

  it('print header has no timestamp on the server', () => {
    const html = renderToString(createElement(PrintHeader));
    expect(html).not.toContain('列印於');
  });
});
