import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoBackend } from '../js/backend-demo.js';
import { erzeugeKueche } from '../js/kueche.js';

function ablage() {
  const daten = new Map();
  return { getItem: k => daten.get(k) ?? null, setItem: (k, v) => daten.set(k, String(v)), removeItem: k => daten.delete(k) };
}
function neu() {
  let uhr = 1000;
  const backend = demoBackend(ablage(), () => ++uhr);
  return { k: erzeugeKueche(backend), backend };
}
const punkte = k => Object.entries(k.stand().mep ?? {});

test('Punkte hinzufügen mit allen Feldern', async () => {
  const { k } = neu();
  await k.mep.hinzufuegen(['A', 'B']);
  const liste = punkte(k);
  assert.equal(liste.length, 2);
  for (const [, p] of liste) {
    assert.equal(p.erledigt, false);
    assert.equal(typeof p.geaendert, 'number');
    assert.equal(typeof p.erstellt, 'number');
    assert.equal(typeof p.reihenfolge, 'number');
  }
  assert.ok(liste.find(([, p]) => p.text === 'A')[1].reihenfolge < liste.find(([, p]) => p.text === 'B')[1].reihenfolge);
});

test('Abhaken setzt geaendert und erledigt_am, Aufheben löscht erledigt_am', async () => {
  const { k } = neu();
  await k.mep.hinzufuegen(['A']);
  const [id, vorher] = punkte(k)[0];
  await k.mep.setzeErledigt(id, true);
  const p = k.stand().mep[id];
  assert.equal(p.erledigt, true);
  assert.ok(p.geaendert > vorher.geaendert);
  assert.equal(typeof p.erledigt_am, 'number');
  await k.mep.setzeErledigt(id, false);
  assert.equal(k.stand().mep[id].erledigt_am, undefined);
});

test('Text ändern; leerer Text löscht den Punkt', async () => {
  const { k } = neu();
  await k.mep.hinzufuegen(['A']);
  const [id, vorher] = punkte(k)[0];
  await k.mep.aendereText(id, '  Suppe  ');
  assert.equal(k.stand().mep[id].text, 'Suppe');
  assert.ok(k.stand().mep[id].geaendert > vorher.geaendert);
  await k.mep.aendereText(id, '   ');
  assert.equal(k.stand().mep?.[id], undefined);
});

test('Erledigte löschen lässt nur offene', async () => {
  const { k } = neu();
  await k.mep.hinzufuegen(['A', 'B', 'C']);
  const ids = punkte(k).map(([id]) => id);
  await k.mep.setzeErledigt(ids[0], true);
  await k.mep.setzeErledigt(ids[2], true);
  await k.mep.erledigteLoeschen();
  assert.deepEqual(punkte(k).map(([, p]) => p.text), ['B']);
});

test('Posten: Datum, Zeilen, verschieben, leeren behält Datum', async () => {
  const { k } = neu();
  await k.posten.setzeDatum('2026-11-28');
  await k.posten.hinzufuegen({ posten: 'Warm', person: 'Anna' });
  await k.posten.hinzufuegen({ posten: 'Kalt', person: 'Luca' });
  const reihe = () => Object.values(k.stand().posten.eintraege).sort((a, b) => a.reihenfolge - b.reihenfolge).map(e => e.posten);
  assert.deepEqual(reihe(), ['Warm', 'Kalt']);
  const idKalt = Object.entries(k.stand().posten.eintraege).find(([, e]) => e.posten === 'Kalt')[0];
  await k.posten.verschiebe(idKalt, -1);
  assert.deepEqual(reihe(), ['Kalt', 'Warm']);
  await k.posten.aendere(idKalt, { person: 'Mia' });
  assert.equal(k.stand().posten.eintraege[idKalt].person, 'Mia');
  await k.posten.loeschen(idKalt);
  assert.deepEqual(reihe(), ['Warm']);
  await k.posten.leeren();
  assert.equal(k.stand().posten.datum, '2026-11-28');
  assert.equal(k.stand().posten.eintraege, undefined);
});

test('Stammlisten pflegen', async () => {
  const { k } = neu();
  await k.stamm.hinzufuegen('posten', 'Warm');
  await k.stamm.hinzufuegen('posten', 'Kalt');
  await k.stamm.hinzufuegen('personen', 'Anna');
  const posten = () => Object.values(k.stand().stamm.posten).sort((a, b) => a.reihenfolge - b.reihenfolge).map(p => p.name);
  assert.deepEqual(posten(), ['Warm', 'Kalt']);
  const idKalt = Object.entries(k.stand().stamm.posten).find(([, p]) => p.name === 'Kalt')[0];
  await k.stamm.verschiebe(idKalt, -1);
  assert.deepEqual(posten(), ['Kalt', 'Warm']);
  await k.stamm.umbenennen('posten', idKalt, 'Garde-manger');
  assert.deepEqual(posten(), ['Garde-manger', 'Warm']);
  const idAnna = Object.keys(k.stand().stamm.personen)[0];
  await k.stamm.loeschen('personen', idAnna);
  assert.equal(k.stand().stamm.personen, undefined);
  await assert.rejects(k.stamm.hinzufuegen('falsch', 'x'));
});

test('beobachte meldet jede Änderung, Abmelden der Beobachtung wirkt', async () => {
  const { k } = neu();
  const gesehen = [];
  const aus = k.beobachte(s => gesehen.push(Object.keys(s.mep ?? {}).length));
  await k.mep.hinzufuegen(['A']);
  await k.mep.hinzufuegen(['B']);
  aus();
  await k.mep.hinzufuegen(['C']);
  assert.deepEqual(gesehen, [0, 1, 2]);
});

test('Demo behält Daten über Neuladen', async () => {
  const speicher = ablage();
  const erste = erzeugeKueche(demoBackend(speicher));
  await erste.mep.hinzufuegen(['A']);
  const zweite = erzeugeKueche(demoBackend(speicher));
  assert.equal(Object.values(zweite.stand().mep)[0].text, 'A');
});

test('Punkte mit Posten-Kürzel hinzufügen', async () => {
  const { k } = neu();
  await k.mep.hinzufuegen(['Risotto', 'Brot'], 'E');
  await k.mep.hinzufuegen(['Salat']);
  const nachText = Object.fromEntries(punkte(k).map(([, p]) => [p.text, p.posten]));
  assert.deepEqual(nachText, { Risotto: 'E', Brot: 'E', Salat: undefined });
});

test('Posten eines Punkts ändern, ohne geaendert zu setzen', async () => {
  const { k } = neu();
  await k.mep.hinzufuegen(['Risotto']);
  const [id, vorher] = punkte(k)[0];
  await k.mep.setzePosten(id, 'SC');
  assert.equal(k.stand().mep[id].posten, 'SC');
  assert.equal(k.stand().mep[id].geaendert, vorher.geaendert);
  await k.mep.setzePosten(id, '');
  assert.equal(k.stand().mep[id].posten, undefined);
});

test('Posten der Auswahlliste mit Kürzel', async () => {
  const { k } = neu();
  await k.stamm.hinzufuegen('posten', 'Saucier', ' sc ');
  const [id, p] = Object.entries(k.stand().stamm.posten)[0];
  assert.equal(p.kuerzel, 'SC');
  await k.stamm.setzeKuerzel(id, 'S');
  assert.equal(k.stand().stamm.posten[id].kuerzel, 'S');
});

test('Brigade-Posten einfügen, ohne Doppelte', async () => {
  const { k } = neu();
  await k.stamm.hinzufuegen('posten', 'Saucier');
  await k.stamm.brigadeEinfuegen();
  await k.stamm.brigadeEinfuegen();
  const liste = Object.values(k.stand().stamm.posten).sort((a, b) => a.reihenfolge - b.reihenfolge);
  assert.deepEqual(liste.map(p => `${p.name}:${p.kuerzel ?? ''}`),
    ['Saucier:SC', 'Küchenchef:KC', 'Sous-Chef:KS', 'Garde-manger:G', 'Entremetier:E', 'Cleaning:K', 'Michael:MP']);
});
