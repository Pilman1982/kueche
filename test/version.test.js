import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Gegen veraltete Dateien im Browser-Zwischenspeicher: index.html und alle eigenen Importe tragen
// dieselbe Versionsnummer (?v=…). Setzen mit: node werkzeug/version.mjs
test('alle Dateien tragen dieselbe Version', () => {
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const funde = [...index.matchAll(/(?:href|src)="(?:css|js)\/[\w-]+\.(?:css|js)\?v=(\w+)"/g)].map(m => m[1]);
  for (const datei of readdirSync(new URL('../js/', import.meta.url))) {
    const text = readFileSync(new URL(`../js/${datei}`, import.meta.url), 'utf8');
    for (const m of text.matchAll(/from '\.\/([\w-]+\.js)(\?v=(\w+))?'/g)) {
      assert.ok(m[3], `${datei}: Import ${m[1]} ohne Version`);
      funde.push(m[3]);
    }
  }
  assert.ok(funde.length >= 3, 'zu wenige versionierte Verweise');
  assert.equal(new Set(funde).size, 1, `verschiedene Versionen: ${[...new Set(funde)].join(', ')}`);
});
