import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// The page only helps if it is reachable, so each entry point must name the route.
describe('universities page wiring', () => {
  it('registers the route, nav links and prerender entry', () => {
    expect(src('src/App.tsx')).toContain('path="/universities"');
    expect(src('src/components/Header.tsx').match(/to="\/universities\/"/g)?.length).toBe(2);
    expect(src('src/entry-server.tsx')).toContain("page('/universities'");
  });

  it('page links the lookup tools from the single lookup.json source', () => {
    const page = src('src/pages/Universities.tsx');
    expect(page).toContain('recommendations/lookup.json');
    expect(page).toContain('/recommendation/lookup/');
  });
});
