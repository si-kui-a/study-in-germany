import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Guests must browse without being nagged to log in (2026-11-30, reverses PAT-161).
// These are source-level contracts: the behaviour lives in React effects and a
// build plugin that the unit-test environment does not render.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('guest access', () => {
  it('mounts no app-wide login or consent prompt', () => {
    expect(read('src/App.tsx')).not.toMatch(/LoginPrompt|ConsentPrompt/);
  });

  it('shows onboarding only until it has been completed or skipped once', () => {
    const home = read('src/pages/Home.tsx');
    expect(home).toMatch(/setOnboardingOpen\(\s*!user\s*&&\s*!isOnboardingCompleted\(\)\s*\)/);
  });

  it('keeps login-only board tabs clickable and explains why', () => {
    const board = read('src/pages/Board.tsx');
    expect(board).not.toMatch(/disabled=\{!user\}/);
    expect(board).toMatch(/<GuestLoginButton onClick=\{signInWithGoogle\}/);
  });

  it('ships CSP and referrer policy as build-time meta tags', () => {
    const vite = read('vite.config.ts');
    expect(vite).toMatch(/'http-equiv': 'Content-Security-Policy'/);
    expect(vite).toMatch(/name: 'referrer', content: 'strict-origin-when-cross-origin'/);
    expect(vite).toMatch(/plugins: \[[^\]]*securityMeta\(\)/);
  });
});
