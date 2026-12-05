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

/** Montag, für den man das Menü normalerweise einträgt: Mo–Do diese Woche, ab Freitag die nächste. */
export function standardMontag(jetzt = new Date()) {
  const tag = jetzt.getDay(); // 0 = So
  const zumMontag = tag === 0 ? 1 : tag >= 5 ? 8 - tag : 1 - tag;
  return iso(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + zumMontag, 12));
}

/** Ältere Menütage werden gelöscht: alles vor dem Montag der Vorwoche. */
export function aufraeumenVor(jetzt = new Date()) {
  const zurueck = (jetzt.getDay() + 6) % 7 + 7;
  return iso(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - zurueck, 12));
}

/** Kochtage des Plans: Montag bis Donnerstag dieser und der nächsten Woche. */
export function planTage(montag) {
  return [0, 1, 2, 3, 7, 8, 9, 10].map(n => plusTage(montag, n));
}

// Montag = 0 … Sonntag = 6; ganze Namen und Kürzel (Mo, Mo.)
const WOCHENTAG = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonntag: 6,
  mo: 0, di: 1, mi: 2, do: 3, fr: 4, sa: 5, so: 6 };
// Überschrift: Wochentag als ganzes Wort, dann optional Datum, dann optional Rest (z. B. «Montag: Risotto»)
const UEBERSCHRIFT = /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)\.?(?![\p{L}])[\s,:–-]*(?:(\d{1,2})\.(\d{1,2})\.(\d{2,4})?)?[\s,:–-]*(.*)$/iu;

/**
 * Eingefügten Wochentext an den Wochentagen aufteilen.
 * Ohne Datum zählt der Wochentag ab `montag`; kommt ein früherer Wochentag wieder, beginnt die nächste Woche.
 * Liefert { tage: { 'YYYY-MM-DD': text }, ohneTag: Text vor dem ersten Wochentag }.
 */
export function menueAufteilen(text, montag) {
  const tage = {};
  const davor = [];
  let aktuell = null;
  let woche = 0;
  let letzter = -1;
  for (const roh of String(text ?? '').split(/\r?\n/)) {
    const zeile = roh.trim();
    const m = UEBERSCHRIFT.exec(zeile);
    if (m) {
      const wt = WOCHENTAG[m[1].toLowerCase()];
      if (m[2]) {
        const basis = datumAus(montag);
        let jahr = m[4] ? Number(m[4].length === 2 ? `20${m[4]}` : m[4]) : basis.getFullYear();
        let d = new Date(jahr, Number(m[3]) - 1, Number(m[2]), 12);
        // Ohne Jahr: das Jahr nehmen, das am nächsten beim gewählten Montag liegt (Dezember → Januar)
        if (!m[4] && d - basis < -180 * 864e5) d = new Date(jahr + 1, d.getMonth(), d.getDate(), 12);
        if (!m[4] && d - basis > 180 * 864e5) d = new Date(jahr - 1, d.getMonth(), d.getDate(), 12);
        aktuell = iso(d);
      } else {
        if (wt <= letzter) woche += 1;
        aktuell = plusTage(montag, woche * 7 + wt);
      }
      letzter = wt;
      tage[aktuell] = tage[aktuell] ?? [];
      if (m[5].trim()) tage[aktuell].push(m[5].trim());
    } else if (aktuell) {
      if (zeile) tage[aktuell].push(zeile);
    } else if (zeile) {
      davor.push(zeile);
    }
  }
  const ergebnis = {};
  for (const [tag, zeilen] of Object.entries(tage)) if (zeilen.length) ergebnis[tag] = zeilen.join('\n');
  return { tage: ergebnis, ohneTag: davor.join('\n') };
}
