import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Resolved from the project root, where Vitest runs.
const css = readFileSync('src/shared/styles/tokens.css', 'utf8');

function color(name: string): string {
  const value = new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(css)?.[1];
  if (!value) throw new Error(`missing token ${name}`);
  return value;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(color(a)), luminance(color(b))].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe('text colour contrast (WCAG AA, 4.5:1)', () => {
  const backgrounds = ['white', 'soft-white', 'cream', 'baby-pink'];
  for (const text of ['deep-brown', 'mocha', 'deep-rose']) {
    it.each(backgrounds)(`${text} on %s`, (background) => {
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('white on deep-rose (primary button)', () => {
    expect(contrast('white', 'deep-rose')).toBeGreaterThanOrEqual(4.5);
  });
});
