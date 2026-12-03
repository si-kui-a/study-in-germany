import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every page with a filter bar must use the shared FilterChip (same look, counts, aria-pressed),
// so the school, university and resource bars cannot drift apart again.
const BARS = [
  'src/pages/Schools.tsx',
  'src/pages/Universities.tsx',
  'src/pages/RecommendationCategory.tsx',
  'src/components/CareerBoard.tsx',
  'src/components/GermanLearningBoard.tsx',
  'src/pages/Board.tsx',
];

describe('filter bars share FilterChip', () => {
  for (const file of BARS) {
    it(`${file} uses FilterChip and has no hand-made toggle chip`, () => {
      const src = readFileSync(file, 'utf8');
      expect(src).toContain("import FilterChip from");
      expect(src).toContain('<FilterChip');
      // No hand-made chip styling left (tab bars included, whatever the text size).
      expect(src).not.toContain('bg-brand-burgundy/5');
      // The old hand-made chip styling for multi-select options.
      expect(src).not.toMatch(/border-brand-burgundy text-brand-burgundy bg-brand-burgundy\/5[\s\S]{0,200}text-xs/);
    });
  }
});
