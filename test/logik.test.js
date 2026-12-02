import { test } from 'node:test';
import assert from 'node:assert/strict';
import { texteAusEingabe, mepSortiert, nachReihenfolge, morgenIso, datumText, tausch } from '../js/logik.js';

test('mehrere Zeilen werden einzelne Punkte', () => {
  assert.deepEqual(texteAusEingabe('Suppe kochen\n\n  5 kg  Zwiebeln \r\nSauce "Béarnaise" 🍳'),
    ['Suppe kochen', '5 kg Zwiebeln', 'Sauce "Béarnaise" 🍳']);
});
test('leere Eingabe ergibt nichts', () => assert.deepEqual(texteAusEingabe('  \n \n'), []));

test('offen zuerst, dann erledigt, je nach Reihenfolge', () => {
  const mep = { a: { text: 'A', erledigt: true, reihenfolge: 1 }, b: { text: 'B', erledigt: false, reihenfolge: 2 },
    c: { text: 'C', erledigt: false, reihenfolge: 1 }, d: { erledigt: false } };
  assert.deepEqual(mepSortiert(mep).map(x => x.id), ['c', 'b', 'a']);
});
test('mepSortiert ohne Daten', () => assert.deepEqual(mepSortiert(undefined), []));

test('nachReihenfolge', () => {
  assert.deepEqual(nachReihenfolge({ x: { reihenfolge: 2 }, y: { reihenfolge: 1 } }).map(e => e.id), ['y', 'x']);
});

test('morgen über Monatsende', () => assert.equal(morgenIso(new Date(2026, 10, 30, 22, 0)), '2026-12-01'));
test('morgen über Jahresende', () => assert.equal(morgenIso(new Date(2026, 11, 31, 8, 0)), '2027-01-01'));
test('Datum ausgeschrieben', () => assert.equal(datumText('2026-11-28'), 'Samstag, 28.11.2026'));
test('Datum ungültig', () => assert.equal(datumText(''), ''));

test('tausch nach oben', () => {
  assert.deepEqual(tausch([{ id: 'x', reihenfolge: 1 }, { id: 'y', reihenfolge: 2 }], 'y', -1),
    [{ id: 'y', reihenfolge: 1 }, { id: 'x', reihenfolge: 2 }]);
});
test('tausch am Rand', () => assert.equal(tausch([{ id: 'x', reihenfolge: 1 }], 'x', -1), null));
test('tausch bei gleicher Reihenfolge', () => {
  assert.deepEqual(tausch([{ id: 'x', reihenfolge: 5 }, { id: 'y', reihenfolge: 5 }], 'x', 1),
    [{ id: 'x', reihenfolge: 6 }, { id: 'y', reihenfolge: 5 }]);
});

test('Postenliste mit Kürzel für die Auswahl', async () => {
  const { postenAuswahl } = await import('../js/logik.js');
  assert.deepEqual(postenAuswahl({ a: { name: 'Saucier', kuerzel: 'SC', reihenfolge: 2 }, b: { name: 'Küchenchef', kuerzel: 'KC', reihenfolge: 1 }, c: { name: 'Ohne', reihenfolge: 3 } }),
    [{ kuerzel: 'KC', name: 'Küchenchef' }, { kuerzel: 'SC', name: 'Saucier' }]);
});
