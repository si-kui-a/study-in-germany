import { describe, expect, it } from 'vitest';
import { collectPages, evaluate, liveUrl } from '../scripts/monitor-price-pages.mjs';

const fact = (source_url, verified_at) => ({ source_url, verified_at });
const [page] = collectPages([{ id: 'a', facts: [fact('https://x.example/p', '2026-12-03')] }]);
const stored = { [page.url]: { hash: 'old', verified_at: '2026-12-03' } };

describe('price page monitor', () => {
  it('watches the live page behind an archived source and keeps the newest date', () => {
    expect(liveUrl('http://web.archive.org/web/20261030041606/https://www.mawista.com/en/')).toBe('https://www.mawista.com/en/');
    const pages = collectPages([
      { id: 'a', facts: [fact('https://x.example/p', '2026-12-03'), fact('https://x.example/p', '2026-12-16')] },
      { id: 'b', facts: [fact('https://x.example/p', '2026-12-10')] },
      { id: 'c' },
    ]);
    expect(pages).toEqual([{ url: 'https://x.example/p', verified_at: '2026-12-16', ids: ['a', 'b'] }]);
  });

  it('keeps reporting a change until verified_at is bumped', () => {
    const first = evaluate([page], { [page.url]: { hash: 'new' } }, stored);
    expect(first.changed).toHaveLength(1);
    expect(evaluate([page], { [page.url]: { hash: 'new' } }, first.next).changed).toHaveLength(1);
    const bumped = evaluate([{ ...page, verified_at: '2026-12-20' }], { [page.url]: { hash: 'new' } }, first.next);
    expect(bumped.changed).toHaveLength(0);
    expect(bumped.next[page.url].hash).toBe('new');
  });

  it('lists a blocked page as undetectable without losing its baseline', () => {
    const out = evaluate([page], { [page.url]: { undetectable: 'HTTP 403' } }, stored);
    expect(out.undetectable).toHaveLength(1);
    expect(out.next[page.url].hash).toBe('old');
  });

  it('keeps a page that was once unstable out of the comparison until re-checked', () => {
    const seen = evaluate([page], { [page.url]: { undetectable: 'x', unstable: true } }, stored);
    const lucky = evaluate([page], { [page.url]: { hash: 'other' } }, seen.next);
    expect([lucky.changed.length, lucky.undetectable.length]).toEqual([0, 1]);
    expect(evaluate([{ ...page, verified_at: '2026-12-20' }], { [page.url]: { hash: 'other' } }, lucky.next).baselined).toHaveLength(1);
  });

  it('reports a fetch error only the second time in a row', () => {
    const first = evaluate([page], { [page.url]: { error: 'HTTP 500' } }, stored);
    expect(first.failing).toHaveLength(0);
    expect(evaluate([page], { [page.url]: { error: 'HTTP 500' } }, first.next).failing).toHaveLength(1);
  });
});
