// Speicher wählen: Demo (nur dieser Browser) mit ?demo=1 oder solange config.js Platzhalter enthält,
// sonst Firebase.
import { FIREBASE } from './config.js';
import { demoBackend } from './backend-demo.js';
import { erzeugeKueche } from './kueche.js';

export function demoGewuenscht(adresse = globalThis.location?.search ?? '', config = FIREBASE) {
  return new URLSearchParams(adresse).has('demo') || JSON.stringify(config).includes('PLATZHALTER');
}

export async function erzeugeSpeicher() {
  if (demoGewuenscht()) return erzeugeKueche(demoBackend());
  const { firebaseBackend } = await import('./backend-firebase.js');
  return erzeugeKueche(await firebaseBackend(FIREBASE));
}
