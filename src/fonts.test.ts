import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Read from disk: Vitest does not load CSS, so a ?raw import comes back empty.
const css = readFileSync(resolve(__dirname, 'index.css'), 'utf8');

describe('app font', () => {
  it('numbers use a font with plain zeros and the cedi sign', () => {
    const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    const numeralFaces = faces.filter((f) => /font-family:\s*['"]Stella Numerals['"]/.test(f));
    expect(numeralFaces.length).toBeGreaterThanOrEqual(3);
    for (const face of numeralFaces) {
      expect(face).toMatch(/unicode-range:\s*U\+0030-0039,\s*U\+20B5,\s*U\+002C,\s*U\+002E;/);
      expect(face).toContain('local(');
      expect(face).not.toContain('url(');
    }
    const weights = numeralFaces.map((f) => f.match(/font-weight:\s*(\d+)/)?.[1]);
    expect(weights).toEqual(expect.arrayContaining(['400', '700', '800']));

    const body = css.match(/body\s*{[^}]*}/)?.[0] ?? '';
    expect(body).toMatch(/font-family:\s*['"]Stella Numerals['"],\s*['"]Atkinson Hyperlegible Next['"]/);
    expect(css).toMatch(/--font-sans:\s*['"]Stella Numerals['"],\s*['"]Atkinson Hyperlegible Next['"]/);
  });
});
