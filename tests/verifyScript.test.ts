import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The checks `npm run verify` chains, in the order the CI runs them
// (ci.yml), without the Playwright E2E step.
const CI_STEPS = [
  'npm run typecheck',
  'npm run typecheck:e2e',
  'npm run lint',
  'npm run format:check',
  'npm test',
  'npm run build',
  'npm ci --prefix site',
  'npm run build --prefix site',
];

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const verify = pkg.scripts?.verify ?? '';

describe('npm run verify', () => {
  it('exists', () => {
    expect(verify).toBeTruthy();
  });

  it('runs the CI checks in the CI order, without the E2E tests', () => {
    const steps = verify.split('&&').map((s: string) => s.trim());
    expect(steps).toEqual(CI_STEPS);
  });

  it('does not run the Playwright E2E tests', () => {
    // `typecheck:e2e` (the E2E typecheck) is fine; `npm run e2e` is not.
    expect(verify).not.toMatch(/(^|&&)\s*npm run e2e\b/);
    expect(verify).not.toContain('playwright');
  });
});
