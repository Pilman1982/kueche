// Alle Änderungen an den Küchen-Listen, einmal für beide Speicher (Demo und Firebase).
// Datenmodell unter /kueche (wie auf dem Kindle):
//   mep/<id>: text, erledigt, erstellt, erledigt_am, reihenfolge, geaendert, posten (Kürzel, z. B. «E»)
//   posten: datum, eintraege/<id>: posten, person, reihenfolge
//   stamm/posten/<id>: name, kuerzel, reihenfolge;  stamm/personen/<id>: name
// «geaendert» setzt jede Änderung eines Punkts: Daran erkennt der Kindle, dass ein altes Häkchen von ihm
// nicht mehr gilt, weil der Punkt hier inzwischen geändert wurde.
import { nachReihenfolge, tausch } from './logik.js';

const ARTEN = ['posten', 'personen'];

/** Michaels Brigade (2.12.2026): Name und Kürzel. */
export const BRIGADE = [
  { name: 'Küchenchef', kuerzel: 'KC' },
  { name: 'Sous-Chef', kuerzel: 'KS' },
  { name: 'Garde-manger', kuerzel: 'G' },
  { name: 'Saucier', kuerzel: 'SC' },
  { name: 'Entremetier', kuerzel: 'E' },
  { name: 'Cleaning', kuerzel: 'K' },
  { name: 'Michael', kuerzel: 'MP' },
];

const kuerzel = text => String(text ?? '').replace(/\s+/g, '').toUpperCase().slice(0, 4);

export function erzeugeKueche(b) {
  const stand = () => b.stand() ?? {};
  const naechste = objekt => Math.max(0, ...nachReihenfolge(objekt).map(e => Number(e.reihenfolge) || 0)) + 1;
  const pruefeArt = art => { if (!ARTEN.includes(art)) throw new Error(`Unbekannte Liste: ${art}`); };

  const verschiebe = async (pfad, objekt, id, richtung) => {
    const neu = tausch(nachReihenfolge(objekt), id, richtung);
    if (!neu) return;
    await b.aktualisiere(Object.fromEntries(neu.map(e => [`${pfad}/${e.id}/reihenfolge`, e.reihenfolge])));
  };

  return {
    demo: Boolean(b.demo),
    stand,
    beobachte: (cb, fehler) => b.beobachte(s => cb(s ?? {}), fehler),
    anmelden: (email, passwort) => b.anmelden(email, passwort),
    abmelden: () => b.abmelden(),
    beobachteAnmeldung: cb => b.beobachteAnmeldung(cb),

    mep: {
      async hinzufuegen(texte, posten = '') {
        const basis = Date.now();
        const aenderungen = {};
        const k = kuerzel(posten);
        texte.forEach((text, i) => {
          aenderungen[`mep/${b.neueId()}`] = {
            text, erledigt: false, erstellt: b.zeit(), reihenfolge: basis + i, geaendert: b.zeit(),
            ...(k ? { posten: k } : {}),
          };
        });
        if (Object.keys(aenderungen).length) await b.aktualisiere(aenderungen);
      },
      async setzeErledigt(id, wert) {
        await b.aktualisiere({
          [`mep/${id}/erledigt`]: Boolean(wert),
          [`mep/${id}/erledigt_am`]: wert ? b.zeit() : null,
          [`mep/${id}/geaendert`]: b.zeit(),
        });
      },
      async aendereText(id, text) {
        const sauber = String(text ?? '').replace(/\s+/g, ' ').trim();
        if (!sauber) return this.loeschen(id);
        await b.aktualisiere({ [`mep/${id}/text`]: sauber, [`mep/${id}/geaendert`]: b.zeit() });
      },
      // Posten ändern ohne «geaendert»: Ein Häkchen, das der Kindle offline gesetzt hat, bleibt dann gültig
      async setzePosten(id, posten) {
        await b.aktualisiere({ [`mep/${id}/posten`]: kuerzel(posten) || null });
      },
      async loeschen(id) {
        await b.aktualisiere({ [`mep/${id}`]: null });
      },
      async erledigteLoeschen() {
        const weg = Object.entries(stand().mep ?? {}).filter(([, p]) => p?.erledigt).map(([id]) => [`mep/${id}`, null]);
        if (weg.length) await b.aktualisiere(Object.fromEntries(weg));
      },
    },

    posten: {
      async setzeDatum(iso) {
        await b.aktualisiere({ 'posten/datum': iso || null });
      },
      async hinzufuegen({ posten = '', person = '' } = {}) {
        await b.aktualisiere({
          [`posten/eintraege/${b.neueId()}`]: { posten, person, reihenfolge: naechste(stand().posten?.eintraege) },
        });
      },
      async aendere(id, teil) {
        const aenderungen = {};
        for (const feld of ['posten', 'person']) {
          if (feld in teil) aenderungen[`posten/eintraege/${id}/${feld}`] = String(teil[feld] ?? '').trim();
        }
        if (Object.keys(aenderungen).length) await b.aktualisiere(aenderungen);
      },
      async loeschen(id) {
        await b.aktualisiere({ [`posten/eintraege/${id}`]: null });
      },
      async verschiebe(id, richtung) {
        await verschiebe('posten/eintraege', stand().posten?.eintraege, id, richtung);
      },
      async leeren() {
        await b.aktualisiere({ 'posten/eintraege': null });
      },
    },

    stamm: {
      async hinzufuegen(art, name, kurz = '') {
        pruefeArt(art);
        const sauber = String(name ?? '').trim();
        if (!sauber) return;
        const k = kuerzel(kurz);
        const eintrag = art === 'posten'
          ? { name: sauber, reihenfolge: naechste(stand().stamm?.posten), ...(k ? { kuerzel: k } : {}) }
          : { name: sauber };
        await b.aktualisiere({ [`stamm/${art}/${b.neueId()}`]: eintrag });
      },
      async umbenennen(art, id, name) {
        pruefeArt(art);
        const sauber = String(name ?? '').trim();
        if (!sauber) return this.loeschen(art, id);
        await b.aktualisiere({ [`stamm/${art}/${id}/name`]: sauber });
      },
      async loeschen(art, id) {
        pruefeArt(art);
        await b.aktualisiere({ [`stamm/${art}/${id}`]: null });
      },
      async verschiebe(id, richtung) {
        await verschiebe('stamm/posten', stand().stamm?.posten, id, richtung);
      },
      async setzeKuerzel(id, kurz) {
        await b.aktualisiere({ [`stamm/posten/${id}/kuerzel`]: kuerzel(kurz) || null });
      },
      // Fehlende Brigade-Posten anhängen; vorhandene (gleicher Name) bekommen ihr Kürzel, falls es fehlt
      async brigadeEinfuegen() {
        const vorhanden = nachReihenfolge(stand().stamm?.posten);
        let reihe = naechste(stand().stamm?.posten);
        const aenderungen = {};
        for (const p of BRIGADE) {
          const gleich = vorhanden.find(v => String(v.name).trim().toLowerCase() === p.name.toLowerCase());
          if (gleich) {
            if (!gleich.kuerzel) aenderungen[`stamm/posten/${gleich.id}/kuerzel`] = p.kuerzel;
          } else {
            aenderungen[`stamm/posten/${b.neueId()}`] = { name: p.name, kuerzel: p.kuerzel, reihenfolge: reihe++ };
          }
        }
        if (Object.keys(aenderungen).length) await b.aktualisiere(aenderungen);
      },
    },

    // Menü: menue/<YYYY-MM-DD>/text
    menue: {
      // tage: { 'YYYY-MM-DD': text }; aufraeumenVor: Tage davor werden gelöscht (optional)
      async speichere(tage, aufraeumenVor) {
        const aenderungen = {};
        if (aufraeumenVor) {
          for (const tag of Object.keys(stand().menue ?? {})) if (tag < aufraeumenVor) aenderungen[`menue/${tag}`] = null;
        }
        for (const [tag, text] of Object.entries(tage)) {
          pruefeTag(tag);
          const sauber = String(text ?? '').trim();
          aenderungen[`menue/${tag}`] = sauber ? { text: sauber } : null;
        }
        if (Object.keys(aenderungen).length) await b.aktualisiere(aenderungen);
      },
      async setzeTag(tag, text) {
        pruefeTag(tag);
        const sauber = String(text ?? '').trim();
        await b.aktualisiere({ [`menue/${tag}`]: sauber ? { text: sauber } : null });
      },
    },
  };
}

function pruefeTag(tag) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) throw new Error(`Ungültiger Tag: ${tag}`);
}
