// Neue Versionsnummer für alle eigenen Dateien setzen, damit Browser nach einer Änderung nicht
// alte und neue Dateien mischen (GitHub Pages lässt Dateien 10 Minuten zwischenspeichern).
// Vor jedem Veröffentlichen ausführen:  node werkzeug/version.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const wurzel = new URL('..', import.meta.url);
const jetzt = new Date();
const zwei = n => String(n).padStart(2, '0');
const version = `${jetzt.getFullYear()}${zwei(jetzt.getMonth() + 1)}${zwei(jetzt.getDate())}${zwei(jetzt.getHours())}${zwei(jetzt.getMinutes())}`;

function bearbeite(datei, ersetzen) {
  const pfad = new URL(datei, wurzel);
  const alt = readFileSync(pfad, 'utf8');
  const neu = ersetzen(alt);
  if (neu !== alt) writeFileSync(pfad, neu);
}

bearbeite('index.html', t => t.replace(/((?:href|src)="(?:css|js)\/[\w-]+\.(?:css|js))(\?v=\w+)?"/g, `$1?v=${version}"`));
for (const datei of readdirSync(new URL('js/', wurzel))) {
  bearbeite(`js/${datei}`, t => t.replace(/(from '\.\/[\w-]+\.js)(\?v=\w+)?'/g, `$1?v=${version}'`)
    .replace(/(import\('\.\/[\w-]+\.js)(\?v=\w+)?'\)/g, `$1?v=${version}')`));
}
console.log(`Version ${version} gesetzt.`);
