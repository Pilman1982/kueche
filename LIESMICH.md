# Küche: Mise en place und Posten

Eine einfache Webseite, auf der Michael am PC oder Handy die Mise-en-place-Liste und die Postenliste für den nächsten Tag einträgt. Der Kindle (KOReader-Plugin «Rezepte», eigenes Repo `Rezept-Plugin`) zeigt dieselben Listen und hakt Punkte ab. Beide sprechen mit derselben Firebase Realtime Database.

## Aufbau
- `index.html`, `css/stil.css`, `js/app.js`: Oberfläche (drei Reiter: Mise en place, Posten, Auswahllisten).
- `js/logik.js`: Sortieren, Datum, Zeilen zerlegen (ohne Browser testbar).
- `js/kueche.js`: alle Änderungen an den Listen, einmal für beide Speicher.
- `js/backend-demo.js`: Demo-Speicher im Browser (`?demo=1`).
- `js/backend-firebase.js`: Firebase Auth (E-Mail/Passwort) und Realtime Database, SDK 13.4.0 vom Google-CDN.
- `js/config.js`: Angaben zum Firebase-Projekt. Solange dort `PLATZHALTER` steht, läuft die Seite im Demo-Modus.
- `database.rules.json`: Regeln der Datenbank (Vorlage; in der Firebase-Konsole von Hand veröffentlichen).

Daten unter `/kueche`: `mep/<id>` (text, erledigt, erstellt, erledigt_am, reihenfolge, geaendert, posten = Kürzel), `menue/<YYYY-MM-DD>` (text), `posten` (datum, eintraege/<id>: posten, person, reihenfolge), `stamm/posten/<id>` (name, reihenfolge), `stamm/personen/<id>` (name). Jede Änderung eines Punkts setzt `geaendert`; daran erkennt der Kindle, dass ein altes Häkchen von ihm nicht mehr gilt.

## Veröffentlichen
Vor jedem Push `node werkzeug/version.mjs` ausführen: Es setzt eine neue Versionsnummer (`?v=…`) in `index.html` und an alle eigenen Importe. So mischt kein Browser alte und neue Dateien (GitHub Pages speichert Dateien 10 Minuten zwischen). Der Test `test/version.test.js` prüft, dass überall dieselbe Nummer steht.

## Ausprobieren und testen
- Tests: `npm test`
- Demo: `node werkzeug/server.mjs 8766`, dann `http://localhost:8766/?demo=1`

## Firebase einrichten (einmal)
1. Firebase-Konsole: Projekt «Kueche» anlegen (ohne Analytics).
2. Realtime Database erstellen, Standort `europe-west1`, gesperrter Modus.
3. Authentication: Anbieter «E-Mail/Passwort» einschalten, einen Benutzer anlegen (Passwort setzt Michael selbst), dessen UID notieren. Unter Einstellungen > Autorisierte Domains `pilman1982.github.io` ergänzen.
4. Realtime Database > Regeln: Inhalt von `database.rules.json` einfügen, `MICHAELS_UID` durch die UID ersetzen, veröffentlichen.
5. Projekteinstellungen > Web-App hinzufügen: `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId` in `js/config.js` eintragen. `apiKey` und `databaseURL` auch im Kindle-Plugin in `rezepte.koplugin/kueche/konfig.lua`.

Der Web-API-Schlüssel und die Adresse der Datenbank dürfen öffentlich sein. Geschützt sind die Daten durch die Regeln: Lesen und Schreiben nur mit Michaels Anmeldung.
