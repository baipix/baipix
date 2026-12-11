import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A palette item in a menu wraps its colors onto a second line. The layout comes from CSS only, so the test reads the rules.
const css = readFileSync('src/ui/styles/app.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// The body of the rule whose own selector is exactly `selector`.
function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
}

// The bodies of every rule that lists `selector` among its selectors, grouped or not.
function declarationsFor(selector: string): string {
  return [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter(([, list]) => list.split(',').some((item) => item.trim() === selector))
    .map(([, , body]) => body)
    .join(';');
}

describe('palette items in menus', () => {
  it('wrap their colors onto their own line', () => {
    const rule = ruleBody('.menu-item.has-swatches');
    expect(rule).toMatch(/height:\s*auto/);
    expect(rule).toMatch(/flex-wrap:\s*wrap/);
    expect(rule).toMatch(/row-gap:\s*4px/);
    expect(rule).toMatch(/padding-top:\s*5px/);
    expect(rule).toMatch(/padding-bottom:\s*6px/);
  });

  it('keep the full-width flex layout the item depends on', () => {
    const declarations = declarationsFor('.menu-item.has-swatches');
    expect(declarations).toMatch(/flex-basis:\s*100%/);
    expect(declarations).toMatch(/display:\s*flex/);
  });
});
