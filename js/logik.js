// Reine Logik der Küchen-Webseite (ohne Browser, mit node --test geprüft).
// Sortierung wie auf dem Kindle: offene Punkte zuerst, dann erledigte, jeweils nach «reihenfolge».

const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Eingabe in einzelne Punkte zerlegen: eine Zeile = ein Punkt, Leerräume zusammengefasst. */
export function texteAusEingabe(text) {
  return String(text ?? '').split(/\r?\n/).map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function vergleiche(a, b) {
  const ra = Number(a.reihenfolge) || 0, rb = Number(b.reihenfolge) || 0;
  if (ra !== rb) return ra - rb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Objekt {id: eintrag} als Liste [{id, ...eintrag}] nach «reihenfolge». */
export function nachReihenfolge(objekt) {
  return Object.entries(objekt ?? {}).filter(([, e]) => e && typeof e === 'object')
    .map(([id, e]) => ({ id, ...e })).sort(vergleiche);
}

/** Mise-en-place-Punkte für die Anzeige; Punkte ohne Text fehlen. */
export function mepSortiert(mep) {
  const liste = nachReihenfolge(mep).filter(p => typeof p.text === 'string');
  return [...liste.filter(p => !p.erledigt), ...liste.filter(p => p.erledigt)];
}

/** Posten mit Kürzel für die Auswahl beim Eintragen: [{kuerzel, name}] in der Reihenfolge der Auswahlliste. */
export function postenAuswahl(stammPosten) {
  return nachReihenfolge(stammPosten).filter(p => p.kuerzel).map(p => ({ kuerzel: p.kuerzel, name: p.name }));
}

const zweistellig = n => String(n).padStart(2, '0');

/** Datum des nächsten Tags als «YYYY-MM-DD» in Ortszeit. */
export function morgenIso(jetzt = new Date()) {
  const d = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1, 12);
  return `${d.getFullYear()}-${zweistellig(d.getMonth() + 1)}-${zweistellig(d.getDate())}`;
}

/** «2026-11-28» → «Samstag, 28.11.2026». */
export function datumText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return `${WOCHENTAGE[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

/**
 * Eintrag um eine Stelle verschieben. Liefert die zwei neuen Reihenfolgen
 * [{id, reihenfolge}, {id, reihenfolge}] oder null am Rand.
 */
export function tausch(liste, id, richtung) {
  const i = liste.findIndex(e => e.id === id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= liste.length) return null;
  const a = liste[i], b = liste[j];
  let ra = Number(b.reihenfolge) || 0, rb = Number(a.reihenfolge) || 0;
  if (ra === rb) ra = rb + richtung; // gleiche Reihenfolge: trotzdem eine Stelle weiter
  return [{ id: a.id, reihenfolge: ra }, { id: b.id, reihenfolge: rb }];
}

// ---------- Menü ----------

const iso = d => `${d.getFullYear()}-${zweistellig(d.getMonth() + 1)}-${zweistellig(d.getDate())}`;
const datumAus = text => { const [j, m, t] = text.split('-').map(Number); return new Date(j, m - 1, t, 12); };
const plusTage = (text, n) => { const d = datumAus(text); d.setDate(d.getDate() + n); return iso(d); };

/** Ältere Menütage werden gelöscht: alles vor dem Montag der Vorwoche. */
export function aufraeumenVor(jetzt = new Date()) {
  const zurueck = (jetzt.getDay() + 6) % 7 + 7;
  return iso(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - zurueck, 12));
}

/**
 * Kochtage zur Auswahl: Montag bis Donnerstag, drei Wochen lang, ab dieser Woche
 * (ab Freitag ab der nächsten).
 */
export function menueTage(jetzt = new Date()) {
  const tag = jetzt.getDay(); // 0 = So
  const zumMontag = tag === 0 ? 1 : tag >= 5 ? 8 - tag : 1 - tag;
  const montag = iso(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + zumMontag, 12));
  return [0, 7, 14].flatMap(w => [0, 1, 2, 3].map(t => plusTage(montag, w + t)));
}

/** Vorgewählter Tag: heute, sonst der nächste Kochtag, sonst der letzte. */
export function naechsterKochtag(tage, jetzt = new Date()) {
  const heute = iso(jetzt);
  return tage.find(t => t >= heute) ?? tage[tage.length - 1];
}

/** Menütext bereinigen: Zeilenenden, höchstens eine Leerzeile am Stück, Rand weg. */
export function menueText(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').split('\n').map(z => z.trimEnd())
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
