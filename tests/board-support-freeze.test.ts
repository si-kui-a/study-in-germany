import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// PR2 of the 2026-11-30 SEO/monetisation plan: board demoted, real support page,
// affiliate disclosure, no ads, badge/avatar/follow frozen. Source-level contracts.
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p: string) => readFileSync(join(root, p), 'utf8');

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

// Frozen features: no new screen may start using them. Removing a file from this
// list is fine; adding one needs an explicit decision to unfreeze.
const FROZEN_FEATURE_USERS = [
  'src/assets/icons/badges/index.tsx',
  'src/components/BoardList.tsx',
  'src/components/FollowButton.tsx',
  'src/components/ReviewList.tsx',
  'src/components/UserAvatar.tsx',
  'src/components/UserSubmissionsList.tsx',
  'src/lib/useBadges.ts',
  'src/lib/useFollow.ts',
  'src/pages/Board.tsx',
  'src/pages/MyProfile.tsx',
];
const FROZEN_PATTERN = /FollowButton|useFollow|lib\/badges|useBadges|UserAvatar/;

describe('PR2: board demotion, support, disclosure, freeze', () => {
  it('home no longer features the board', () => {
    const home = read('src/pages/Home.tsx');
    expect(home).not.toMatch(/<HotBoardCarousel/);
    expect(home).not.toMatch(/熱門討論區<\/h2>/);
    expect(read('src/components/HeroSection.tsx')).not.toMatch(/to="\/board"/);
  });

  it('board page lists community links from verified resource entries', () => {
    expect(read('src/pages/Board.tsx')).toMatch(/<CommunityLinks \/>/);
    const ids: string[] = JSON.parse(read('src/data/community-links.json')).recommendation_ids;
    expect(ids.length).toBeGreaterThan(0);
  });

  it('support page renders real channels from data, not a placeholder', () => {
    const support = read('src/pages/Support.tsx');
    expect(support).not.toMatch(/規劃中/);
    expect(support).toMatch(/DONATION_CHANNELS\.map/);
  });

  it('disclosure page is routed and linked from the footer', () => {
    expect(read('src/App.tsx')).toMatch(/path="\/disclosure" element=\{<Disclosure \/>\}/);
    expect(read('src/components/Footer.tsx')).toMatch(/to="\/disclosure\/"/);
  });

  it('affiliate links are labelled and marked rel=sponsored', () => {
    const cat = read('src/pages/RecommendationCategory.tsx');
    expect(cat).toMatch(/item\.affiliate && \(/);
    expect(cat).toMatch(/'sponsored noopener noreferrer'/);
    expect(cat).toMatch(/最後核對 \{item\.updated_at\}/);
  });

  it('Coracle is flagged as closed to new customers wherever it is recommended', () => {
    const files = sourceFiles('src').filter((f) => /Coracle/.test(read(f)));
    for (const f of files) {
      const lines = read(f).split('\n').filter((l) => /'Coracle/.test(l) && !/官方資訊/.test(l));
      for (const l of lines) expect(l, f).toMatch(/2025-08 起停收新戶/);
    }
  });

  it('header names the board 佈告欄 and lists it after FAQ', () => {
    const header = read('src/components/Header.tsx');
    expect(header).not.toMatch(/>\s*討論區\s*</);
    expect(header.indexOf('to="/faq/"')).toBeGreaterThan(-1);
    expect(header.indexOf('to="/faq/"')).toBeLessThan(header.indexOf('to="/board/"'));
  });

  it('resource hub links the disclosure page', () => {
    expect(read('src/pages/Recommendation.tsx')).toMatch(/<Link to="\/disclosure\/">/);
  });

  it('disclosure count and community links come from the resource data', () => {
    expect(read('src/pages/Disclosure.tsx')).toMatch(/ALL_RECOMMENDATIONS\.filter\(\(r\) => r\.affiliate\)/);
    const community = read('src/components/CommunityLinks.tsx');
    expect(community).toMatch(/communityData\.recommendation_ids\.flatMap/);
    expect(read('src/lib/support.ts')).toMatch(/supportData\.channels/);
  });

  it('ships no ad networks', () => {
    const html = read('index.html') + read('vite.config.ts');
    expect(html).not.toMatch(/adsbygoogle|googlesyndication|doubleclick/i);
  });

  it('badge/avatar/follow stay frozen to their current users', () => {
    const users = sourceFiles('src').filter((f) => FROZEN_PATTERN.test(read(f)));
    const extra = users.filter((f) => !FROZEN_FEATURE_USERS.includes(f));
    expect(extra, 'frozen feature spread to new files').toEqual([]);
  });
});
