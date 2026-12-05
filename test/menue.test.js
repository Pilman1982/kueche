import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menueTage, naechsterKochtag, aufraeumenVor } from '../js/logik.js';
import { demoBackend } from '../js/backend-demo.js';
import { erzeugeKueche } from '../js/kueche.js';

test('Auswahl: Montag bis Donnerstag, ab dieser Woche, drei Wochen', () => {
  assert.deepEqual(menueTage(new Date(2026, 11, 10, 9)), [ // Mittwoch 10.12.
    '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10',
    '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17',
    '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']);
});

test('Auswahl am Wochenende beginnt mit der nächsten Woche', () => {
  assert.equal(menueTage(new Date(2026, 11, 5, 9))[0], '2026-12-07'); // Samstag
  assert.equal(menueTage(new Date(2026, 11, 11, 9))[0], '2026-12-14'); // Freitag
  assert.equal(menueTage(new Date(2026, 11, 28, 9))[4], '2027-01-04'); // über den Jahreswechsel
});

test('Vorgewählt: heute, sonst der nächste Kochtag', () => {
  const tage = menueTage(new Date(2026, 11, 8, 9));
  assert.equal(naechsterKochtag(tage, new Date(2026, 11, 8, 9)), '2026-12-08');  // Dienstag
  assert.equal(naechsterKochtag(tage, new Date(2026, 11, 11, 9)), '2026-12-14'); // Freitag
  assert.equal(naechsterKochtag(tage, new Date(2027, 0, 30, 9)), '2026-12-24');  // nach dem Ende: letzter
});

test('Aufräumen: alles vor dem Montag der Vorwoche', () => {
  assert.equal(aufraeumenVor(new Date(2026, 11, 10, 9)), '2026-11-30');
  assert.equal(aufraeumenVor(new Date(2026, 11, 7, 9)), '2026-11-30');
  assert.equal(aufraeumenVor(new Date(2026, 11, 13, 9)), '2026-11-30');
});

function ablage() {
  const d = new Map();
  return { getItem: k => d.get(k) ?? null, setItem: (k, v) => d.set(k, String(v)) };
}

test('Tag speichern (Text bereinigt), leer löscht, alte Tage werden aufgeräumt', async () => {
  const k = erzeugeKueche(demoBackend(ablage()));
  await k.menue.setzeTag('2026-11-23', 'Alt');
  await k.menue.setzeTag('2026-12-07', '  Kürbissuppe\r\n\r\n\r\nRisotto  \n', '2026-11-30');
  assert.deepEqual(Object.keys(k.stand().menue), ['2026-12-07']);
  assert.equal(k.stand().menue['2026-12-07'].text, 'Kürbissuppe\n\nRisotto');
  await k.menue.setzeTag('2026-12-07', '   ');
  assert.equal(k.stand().menue, undefined);
  await assert.rejects(k.menue.setzeTag('kaputt', 'x'));
});
