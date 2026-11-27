// Firebase-Speicher: Anmeldung mit E-Mail und Passwort (Firebase Auth), Daten in der Realtime Database
// unter /kueche. Wer lesen und schreiben darf, steht in database.rules.json (nur Michaels Benutzer).
// Gleiche Schnittstelle wie backend-demo.js.

/** Version des Firebase JS SDK (modulare API), wie bei Rabiosa. Nur hier ändern. */
export const FIREBASE_VERSION = '13.4.0';
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-`;

const AUTH_FEHLER = {
  'auth/invalid-email': 'E-Mail-Adresse ist ungültig.',
  'auth/missing-password': 'Bitte Passwort eingeben.',
  'auth/invalid-credential': 'E-Mail oder Passwort stimmt nicht.',
  'auth/invalid-login-credentials': 'E-Mail oder Passwort stimmt nicht.',
  'auth/wrong-password': 'E-Mail oder Passwort stimmt nicht.',
  'auth/user-not-found': 'E-Mail oder Passwort stimmt nicht.',
  'auth/too-many-requests': 'Zu viele Versuche. Bitte später nochmals.',
  'auth/network-request-failed': 'Kein Netz. Bitte Verbindung prüfen.',
};

export async function firebaseBackend(config) {
  const [{ initializeApp }, auth, db] = await Promise.all([
    import(`${CDN}app.js`), import(`${CDN}auth.js`), import(`${CDN}database.js`),
  ]);
  const app = initializeApp(config);
  const konto = auth.getAuth(app);
  const datenbank = db.getDatabase(app);
  const wurzel = db.ref(datenbank, 'kueche');
  let letzter = {};

  return {
    demo: false,
    stand: () => letzter,
    beobachte(cb, fehler) {
      return db.onValue(wurzel, schnappschuss => {
        letzter = schnappschuss.val() ?? {};
        cb(letzter);
      }, e => fehler?.(e));
    },
    aktualisiere: aenderungen => db.update(wurzel, aenderungen),
    neueId: () => db.push(wurzel).key,
    zeit: () => db.serverTimestamp(),
    async anmelden(email, passwort) {
      try {
        await auth.signInWithEmailAndPassword(konto, email, passwort);
      } catch (e) {
        throw new Error(AUTH_FEHLER[e?.code] ?? 'Anmeldung fehlgeschlagen. Bitte später nochmals.');
      }
    },
    abmelden: () => auth.signOut(konto),
    beobachteAnmeldung: cb => auth.onAuthStateChanged(konto, cb),
  };
}
