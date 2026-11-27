// Demo-Speicher: alles nur in diesem Browser (localStorage), ohne Firebase und ohne Anmeldung.
// Gleiche Schnittstelle wie backend-firebase.js:
//   stand(), beobachte(cb) -> aus(), aktualisiere({ 'pfad/unter/kueche': wert | null }), neueId(), zeit(),
//   anmelden(email, passwort), abmelden(), beobachteAnmeldung(cb) -> aus()
const SCHLUESSEL = 'kueche-demo';

function kopie(wert) {
  return wert === undefined ? undefined : JSON.parse(JSON.stringify(wert));
}

// Wert an einem Pfad setzen (null löscht); leere Objekte verschwinden wie in Firebase
function setze(baum, pfad, wert) {
  const teile = pfad.split('/');
  const kette = [baum];
  let knoten = baum;
  for (const t of teile.slice(0, -1)) {
    if (typeof knoten[t] !== 'object' || knoten[t] === null) knoten[t] = {};
    knoten = knoten[t];
    kette.push(knoten);
  }
  const letzter = teile[teile.length - 1];
  if (wert === null || wert === undefined) delete knoten[letzter];
  else knoten[letzter] = kopie(wert);
  for (let i = teile.length - 2; i >= 0; i--) {
    if (Object.keys(kette[i + 1]).length === 0) delete kette[i][teile[i]];
  }
}

export function demoBackend(ablage = globalThis.localStorage, uhr = () => Date.now()) {
  let baum = {};
  try { baum = JSON.parse(ablage.getItem(SCHLUESSEL) ?? '{}') ?? {}; } catch { baum = {}; }
  const beobachter = new Set();
  let zaehler = 0;

  const melden = () => { for (const cb of beobachter) cb(kopie(baum)); };

  return {
    demo: true,
    stand: () => kopie(baum),
    beobachte(cb) {
      beobachter.add(cb);
      cb(kopie(baum));
      return () => beobachter.delete(cb);
    },
    async aktualisiere(aenderungen) {
      for (const [pfad, wert] of Object.entries(aenderungen)) setze(baum, pfad, wert);
      ablage.setItem(SCHLUESSEL, JSON.stringify(baum));
      melden();
    },
    neueId: () => `d${Date.now().toString(36)}${(zaehler++).toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    zeit: () => uhr(),
    async anmelden() {},
    async abmelden() {},
    beobachteAnmeldung(cb) { cb({ email: 'Demo' }); return () => {}; },
  };
}
