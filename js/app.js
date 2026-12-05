// Oberfläche der Küchen-Webseite. Daten werden immer über textContent bzw. value eingesetzt, nie als HTML.
import { erzeugeSpeicher } from './speicher.js';
import { aufraeumenVor, datumText, menueAufteilen, mepSortiert, morgenIso, nachReihenfolge, planTage, postenAuswahl, standardMontag, texteAusEingabe } from './logik.js';

const $ = id => document.getElementById(id);
const el = (tag, eigenschaften = {}, ...kinder) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eigenschaften)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (v !== undefined && v !== null && v !== false) e[k] = v;
  }
  e.append(...kinder);
  return e;
};

let k;
let stand = {};
let aus = null;
let reiter = 'mep';

function fehler(text) { $('app-fehler').textContent = text ?? ''; }
async function sicher(f) {
  try { fehler(''); await f(); } catch (e) { console.error(e); fehler('Speichern hat nicht geklappt. Bitte Verbindung prüfen.'); }
}

// Fokus und Eingabe merken, damit eine Änderung vom Kindle nicht mitten ins Tippen fährt
function mitFokus(zeichnen) {
  const aktiv = document.activeElement;
  const schluessel = aktiv?.dataset?.schluessel;
  const wert = aktiv?.value;
  const auswahl = schluessel && typeof aktiv.selectionStart === 'number' ? [aktiv.selectionStart, aktiv.selectionEnd] : null;
  zeichnen();
  if (!schluessel) return;
  const neu = document.querySelector(`[data-schluessel="${CSS.escape(schluessel)}"]`);
  if (!neu) return;
  if (wert !== undefined && neu.value !== undefined) neu.value = wert;
  neu.focus();
  if (auswahl) neu.setSelectionRange(...auswahl);
}

function textFeld(wert, schluessel, speichern, label) {
  const feld = el('input', { type: 'text', value: wert ?? '', ariaLabel: label, dataset: { schluessel } });
  let alt = wert ?? '';
  const sichern = () => { if (feld.value.trim() !== alt.trim()) { alt = feld.value; sicher(() => speichern(feld.value)); } };
  feld.addEventListener('change', sichern);
  feld.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); feld.blur(); } });
  return feld;
}

const symbolKnopf = (text, label, f) => el('button', { type: 'button', className: 'symbol', textContent: text, ariaLabel: label, title: label, onclick: () => sicher(f) });

// Auswahl der Posten-Kürzel (leer = ohne Posten); ein Kürzel, das nicht mehr in der Liste steht, bleibt wählbar
function postenOptionen(gewaehlt, leerText, kurz = false) {
  const liste = postenAuswahl(stand.stamm?.posten);
  if (gewaehlt && !liste.some(p => p.kuerzel === gewaehlt)) liste.push({ kuerzel: gewaehlt, name: '' });
  return [el('option', { value: '', textContent: leerText }),
    ...liste.map(p => el('option', { value: p.kuerzel, title: p.name, selected: p.kuerzel === gewaehlt,
      textContent: p.name && !kurz ? `${p.kuerzel} · ${p.name}` : p.kuerzel }))];
}

// ---------- Mise en place ----------
function zeichneMep() {
  const wahl = $('mep-posten');
  const bisher = wahl.value;
  wahl.replaceChildren(...postenOptionen(bisher, 'Posten'));
  wahl.value = bisher;
  const liste = $('mep-liste');
  const punkte = mepSortiert(stand.mep);
  const offen = punkte.filter(p => !p.erledigt).length;
  $('mep-zaehler').textContent = punkte.length ? `${offen} offen, ${punkte.length - offen} erledigt` : '';
  liste.replaceChildren(...punkte.map(p => {
    const li = el('li', { className: p.erledigt ? 'erledigt' : '' });
    const kaestchen = el('input', { type: 'checkbox', checked: Boolean(p.erledigt), ariaLabel: `${p.text} erledigt`,
      onchange: e => sicher(() => k.mep.setzeErledigt(p.id, e.target.checked)) });
    const text = el('span', { className: 'text', textContent: p.text, tabIndex: 0, title: 'Antippen zum Bearbeiten' });
    const bearbeiten = () => {
      const feld = textFeld(p.text, `mep-${p.id}`, wert => k.mep.aendereText(p.id, wert), 'Text bearbeiten');
      feld.addEventListener('blur', () => zeichneMep());
      text.replaceWith(feld);
      feld.focus();
    };
    text.addEventListener('click', bearbeiten);
    text.addEventListener('keydown', e => { if (e.key === 'Enter') bearbeiten(); });
    const posten = el('select', { className: 'abzeichen', ariaLabel: `Posten für ${p.text}`, title: 'Posten',
      onchange: e => sicher(() => k.mep.setzePosten(p.id, e.target.value)) }, ...postenOptionen(p.posten ?? '', '–', true));
    posten.value = p.posten ?? '';
    posten.classList.toggle('leer', !p.posten);
    li.append(kaestchen, text, posten, symbolKnopf('✕', `${p.text} löschen`, () => k.mep.loeschen(p.id)));
    return li;
  }));
  if (!punkte.length) liste.append(el('li', { className: 'leer', textContent: 'Nichts zu tun.' }));
  $('mep-erledigte').hidden = !punkte.some(p => p.erledigt);
}

function mepHinzufuegen() {
  const feld = $('mep-neu');
  const texte = texteAusEingabe(feld.value);
  if (!texte.length) return;
  feld.value = '';
  sicher(() => k.mep.hinzufuegen(texte, $('mep-posten').value));
}

// ---------- Posten ----------
function zeichnePosten() {
  const posten = stand.posten ?? {};
  const datum = posten.datum ?? '';
  if (document.activeElement !== $('posten-datum')) $('posten-datum').value = datum;
  $('posten-datum-text').textContent = datumText(datum);
  $('dl-posten').replaceChildren(...nachReihenfolge(stand.stamm?.posten).map(p => el('option', { value: p.name })));
  $('dl-personen').replaceChildren(...Object.values(stand.stamm?.personen ?? {})
    .map(p => p.name).sort((a, b) => a.localeCompare(b, 'de')).map(name => el('option', { value: name })));
  const zeilen = nachReihenfolge(posten.eintraege);
  $('posten-liste').replaceChildren(...zeilen.map((z, i) => {
    const feldPosten = textFeld(z.posten, `posten-${z.id}-posten`, wert => k.posten.aendere(z.id, { posten: wert }), 'Posten');
    feldPosten.setAttribute('list', 'dl-posten');
    feldPosten.placeholder = 'Posten';
    const feldPerson = textFeld(z.person, `posten-${z.id}-person`, wert => k.posten.aendere(z.id, { person: wert }), 'Person');
    feldPerson.setAttribute('list', 'dl-personen');
    feldPerson.placeholder = 'Person';
    const hoch = symbolKnopf('↑', 'Nach oben', () => k.posten.verschiebe(z.id, -1));
    const runter = symbolKnopf('↓', 'Nach unten', () => k.posten.verschiebe(z.id, 1));
    hoch.disabled = i === 0;
    runter.disabled = i === zeilen.length - 1;
    return el('li', { className: 'posten-zeile' }, feldPosten, feldPerson, hoch, runter,
      symbolKnopf('✕', 'Zeile löschen', () => k.posten.loeschen(z.id)));
  }));
  if (!zeilen.length) $('posten-liste').append(el('li', { className: 'leer', textContent: 'Noch keine Posten eingetragen.' }));
}

// ---------- Auswahllisten ----------
function zeichneStamm() {
  for (const art of ['posten', 'personen']) {
    const eintraege = art === 'posten' ? nachReihenfolge(stand.stamm?.posten)
      : Object.entries(stand.stamm?.personen ?? {}).map(([id, p]) => ({ id, ...p })).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
    $(`stamm-${art}`).replaceChildren(...eintraege.map((e, i) => {
      const li = el('li', {}, textFeld(e.name, `stamm-${art}-${e.id}`, wert => k.stamm.umbenennen(art, e.id, wert), 'Name'));
      if (art === 'posten') {
        const kurz = textFeld(e.kuerzel ?? '', `stamm-kuerzel-${e.id}`, wert => k.stamm.setzeKuerzel(e.id, wert), 'Kürzel');
        kurz.className = 'kuerzel';
        kurz.placeholder = 'Kürzel';
        kurz.maxLength = 4;
        li.append(kurz);
        const hoch = symbolKnopf('↑', 'Nach oben', () => k.stamm.verschiebe(e.id, -1));
        const runter = symbolKnopf('↓', 'Nach unten', () => k.stamm.verschiebe(e.id, 1));
        hoch.disabled = i === 0;
        runter.disabled = i === eintraege.length - 1;
        li.append(hoch, runter);
      }
      li.append(symbolKnopf('✕', `${e.name} löschen`, () => k.stamm.loeschen(art, e.id)));
      return li;
    }));
  }
}

// ---------- Menü ----------
function zeichneMenue() {
  if (!$('menue-montag').value) $('menue-montag').value = standardMontag();
  const montag = $('menue-montag').value;
  const tage = planTage(montag);
  $('menue-tage').replaceChildren(...tage.map((tag, i) => {
    const feld = el('textarea', { rows: 3, value: stand.menue?.[tag]?.text ?? '', ariaLabel: `Menü ${datumText(tag)}`,
      placeholder: 'kein Menü', dataset: { schluessel: `menue-${tag}` } });
    let alt = feld.value;
    feld.addEventListener('change', () => {
      if (feld.value.trim() === alt.trim()) return;
      alt = feld.value;
      sicher(() => k.menue.setzeTag(tag, feld.value));
    });
    const kopf = el('h3', { textContent: datumText(tag) });
    const box = el('div', { className: 'menue-tag' }, kopf, feld);
    return i === 4 ? [el('p', { className: 'zaehler', textContent: 'Nächste Woche' }), box] : [box];
  }).flat());
}

function menueEinfuegen() {
  const montag = $('menue-montag').value || standardMontag();
  const { tage, ohneTag } = menueAufteilen($('menue-text').value, montag);
  const anzahl = Object.keys(tage).length;
  if (!anzahl) {
    $('menue-hinweis').textContent = 'Keinen Wochentag gefunden. Jeder Tag braucht eine eigene Zeile wie «Montag» oder «Di 9.12.».';
    return;
  }
  sicher(async () => {
    await k.menue.speichere(tage, aufraeumenVor());
    $('menue-text').value = '';
    const liste = Object.keys(tage).sort().map(t => datumText(t).replace(/^(\S{2})\S*, (\d+\.\d+\.)\d+$/, '$1 $2')).join(', ');
    $('menue-hinweis').textContent = `Gespeichert: ${liste}` + (ohneTag ? ` Nicht übernommen (vor dem ersten Wochentag): «${ohneTag.split('\n')[0]}…»` : '');
  });
}

function zeichne() {
  mitFokus(() => { zeichneMep(); zeichnePosten(); zeichneMenue(); zeichneStamm(); });
}

function zeigeReiter(neu) {
  reiter = neu;
  for (const knopf of document.querySelectorAll('[data-reiter]')) knopf.setAttribute('aria-selected', String(knopf.dataset.reiter === reiter));
  for (const teil of document.querySelectorAll('[data-inhalt]')) teil.hidden = teil.dataset.inhalt !== reiter;
}

// ---------- Anmeldung und Start ----------
function angemeldet(ja) {
  $('anmelden').hidden = ja;
  $('app').hidden = !ja;
  $('abmelden').hidden = !ja || k.demo;
  if (aus) { aus(); aus = null; }
  if (!ja) return;
  let erstes = true;
  aus = k.beobachte(neu => {
    stand = neu;
    // Ohne Datum: morgen vorschlagen (Postenliste ist für den nächsten Tag gedacht)
    if (erstes && !stand.posten?.datum) sicher(() => k.posten.setzeDatum(morgenIso()));
    erstes = false;
    zeichne();
  }, () => fehler('Keine Berechtigung oder keine Verbindung zur Datenbank.'));
}

function verbinden() {
  for (const knopf of document.querySelectorAll('[data-reiter]')) knopf.addEventListener('click', () => zeigeReiter(knopf.dataset.reiter));
  $('mep-form').addEventListener('submit', e => { e.preventDefault(); mepHinzufuegen(); });
  $('menue-form').addEventListener('submit', e => { e.preventDefault(); menueEinfuegen(); });
  $('menue-montag').addEventListener('change', () => zeichneMenue());
  $('mep-neu').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); mepHinzufuegen(); }
  });
  $('mep-erledigte').addEventListener('click', () => {
    if (confirm('Alle erledigten Punkte löschen?')) sicher(() => k.mep.erledigteLoeschen());
  });
  $('posten-datum').addEventListener('change', e => sicher(() => k.posten.setzeDatum(e.target.value)));
  $('posten-neu').addEventListener('click', () => sicher(async () => {
    await k.posten.hinzufuegen({});
    const felder = document.querySelectorAll('#posten-liste input[list="dl-posten"]');
    felder[felder.length - 1]?.focus();
  }));
  $('posten-leeren').addEventListener('click', () => {
    if (confirm('Alle Posten-Zeilen löschen? Das Datum bleibt.')) sicher(() => k.posten.leeren());
  });
  for (const form of document.querySelectorAll('[data-stamm-form]')) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const [feld, kurz] = form.querySelectorAll('input');
      const name = feld.value;
      const kuerzel = kurz?.value ?? '';
      feld.value = '';
      if (kurz) kurz.value = '';
      sicher(() => k.stamm.hinzufuegen(form.dataset.stammForm, name, kuerzel));
    });
  }
  $('brigade').addEventListener('click', () => sicher(() => k.stamm.brigadeEinfuegen()));
  $('anmelde-form').addEventListener('submit', async e => {
    e.preventDefault();
    $('anmelde-fehler').textContent = '';
    try {
      await k.anmelden($('email').value.trim(), $('passwort').value);
      $('passwort').value = '';
    } catch (err) {
      $('anmelde-fehler').textContent = err.message;
    }
  });
  $('abmelden').addEventListener('click', () => sicher(() => k.abmelden()));
}

async function start() {
  try {
    k = await erzeugeSpeicher();
  } catch (e) {
    console.error(e);
    document.querySelector('main').replaceChildren(el('p', { className: 'fehler', textContent: 'Die Seite konnte nicht laden. Bitte Verbindung prüfen und neu laden.' }));
    return;
  }
  $('demo-hinweis').hidden = !k.demo;
  verbinden();
  k.beobachteAnmeldung(benutzer => angemeldet(Boolean(benutzer)));
}

start();
