import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = ['src/index.css', 'src/components/FinalPolish.css']
  .map((p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'))
  .join('\n');
const declarations = (text, tokens) => {
  for (const match of text.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)) tokens[match[1]] = match[2];
};
const luminance = (hex) => {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((part) => {
      const x = parseInt(part, 16) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const ratio = (a, b) => {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
};
for (const theme of ['light', 'dark'])
  test('I9: documented text and essential cell tokens meet contrast in ' + theme, () => {
    const tokens = {};
    for (const block of css.matchAll(/(:root\[data-theme='dark'\]\s*\{|:root\s*\{)([^}]+)}/g)) {
      if (!block[1].includes('dark') || theme === 'dark') declarations(block[2], tokens);
    }
    const pairs = [
      ['fg', 'surface'],
      ['muted', 'surface'],
      ['muted', 'surface-2'],
      ['on-accent', 'accent'],
      ['on-code-toggle', 'code-toggle'],
      ['code-fg', 'code-bg'],
      ['code-muted', 'code-bg'],
      ['nav-fg', 'nav'],
      ['key-white-fg', 'key-white'],
      ['key-black-fg', 'key-black'],
      ['on-danger', 'danger'],
      ...['drums', 'keys', 'mallets', 'strings', 'winds', 'synths'].map((c) => ['on-type', c]),
    ];
    for (const [a, b] of pairs)
      assert.ok(ratio(tokens[a], tokens[b]) >= 4.5, a + '/' + b + ': ' + ratio(tokens[a], tokens[b]));
    for (const bg of ['surface', 'surface-2', 'cell', 'cell-alt'])
      assert.ok(ratio(tokens['cell-line'], tokens[bg]) >= 3, 'cell-line/' + bg);
  });
