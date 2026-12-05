import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menueAufteilen, standardMontag, planTage } from '../js/logik.js';
import { demoBackend } from '../js/backend-demo.js';
import { erzeugeKueche } from '../js/kueche.js';

test('Woche ohne Daten: Wochentage ab dem gewählten Montag', () => {
  const { tage, ohneTag } = menueAufteilen('Montag\nRisotto\nSalat\n\nDienstag:\nFisch\nDonnerstag – Rindsragout', '2026-12-07');
  assert.deepEqual(tage, { '2026-12-07': 'Risotto\nSalat', '2026-12-08': 'Fisch', '2026-12-10': 'Rindsragout' });
  assert.equal(ohneTag, '');
});

test('Zweite Woche: Montag nach Donnerstag zählt eine Woche weiter', () => {
  const { tage } = menueAufteilen('Mo\nA\nDo\nB\nMo\nC\nMi.\nD', '2026-12-07');
  assert.deepEqual(tage, { '2026-12-07': 'A', '2026-12-10': 'B', '2026-12-14': 'C', '2026-12-16': 'D' });
});

test('Datum in der Überschrift hat Vorrang, auch über den Jahreswechsel', () => {
  const { tage } = menueAufteilen('Montag, 29.12.\nGans\nDonnerstag 1.1.2027\nFondue', '2026-12-28');
  assert.deepEqual(tage, { '2026-12-29': 'Gans', '2027-01-01': 'Fondue' });
});

test('Text vor dem ersten Wochentag wird gemeldet', () => {
  const { tage, ohneTag } = menueAufteilen('Menü KW 50\nMontag\nSuppe', '2026-12-07');
  assert.deepEqual(tage, { '2026-12-07': 'Suppe' });
  assert.equal(ohneTag, 'Menü KW 50');
});

test('Wörter, die nur mit einem Wochentag beginnen, sind keine Überschrift', () => {
  const { tage } = menueAufteilen('Montag\nMontagsbrot\nDonnerstagsfisch', '2026-12-07');
  assert.deepEqual(tage, { '2026-12-07': 'Montagsbrot\nDonnerstagsfisch' });
});

test('Standard-Montag: Mo–Do diese Woche, ab Freitag die nächste', () => {
  assert.equal(standardMontag(new Date(2026, 11, 10, 9)), '2026-12-07'); // Mittwoch
  assert.equal(standardMontag(new Date(2026, 11, 11, 9)), '2026-12-14'); // Freitag
  assert.equal(standardMontag(new Date(2026, 11, 13, 9)), '2026-12-14'); // Sonntag
});

test('Plan: Montag bis Donnerstag über zwei Wochen', () => {
  assert.deepEqual(planTage('2026-12-28'),
    ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']);
});

function ablage() {
  const d = new Map();
  return { getItem: k => d.get(k) ?? null, setItem: (k, v) => d.set(k, String(v)) };
}

test('Menü speichern, Tag ändern, leeren Tag löschen, alte Tage aufräumen', async () => {
  const k = erzeugeKueche(demoBackend(ablage()));
  await k.menue.speichere({ '2026-11-30': 'Alt' });
  await k.menue.speichere({ '2026-12-07': 'Risotto', '2026-12-08': 'Fisch' }, '2026-12-07');
  assert.deepEqual(Object.keys(k.stand().menue).sort(), ['2026-12-07', '2026-12-08']);
  await k.menue.setzeTag('2026-12-08', '  Lachs  ');
  assert.equal(k.stand().menue['2026-12-08'].text, 'Lachs');
  await k.menue.setzeTag('2026-12-08', '   ');
  assert.equal(k.stand().menue['2026-12-08'], undefined);
  await assert.rejects(k.menue.setzeTag('kaputt', 'x'));
});

test('Aufräumen: alles vor dem Montag der Vorwoche', async () => {
  const { aufraeumenVor } = await import('../js/logik.js');
  assert.equal(aufraeumenVor(new Date(2026, 11, 10, 9)), '2026-11-30'); // Mi 10.12. → Mo 30.11.
  assert.equal(aufraeumenVor(new Date(2026, 11, 7, 9)), '2026-11-30');  // Mo 7.12.
  assert.equal(aufraeumenVor(new Date(2026, 11, 13, 9)), '2026-11-30'); // So 13.12.
});
