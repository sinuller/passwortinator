/**
 * generator.js – Passwort-Generator
 *
 * Erzeugt zufällige Passwörter aus den gewählten Zeichengruppen.
 * Jede gewählte Gruppe kommt garantiert mindestens einmal vor.
 *
 * Vorgehen (siehe auch docs/generatoren.md):
 *  1. Zeichenvorrat aus allen gewählten Gruppen zusammenstellen
 *     (optional ohne ähnlich aussehende Zeichen).
 *  2. Jedes Zeichen unabhängig und gleichverteilt aus dem Vorrat ziehen
 *     (zufallsIndex() aus main.js, also crypto.getRandomValues mit Rejection Sampling).
 *  3. Fehlt eine gewählte Gruppe, wird das ganze Passwort verworfen und neu gezogen.
 *     So bleibt jedes gültige Passwort genau gleich wahrscheinlich.
 */

import {
  zufallsIndex,
  kopiereText,
  zeigeStaerke,
  stufeAusBits,
  formatiereZahl,
  ansagen,
  zeigeErgebnisText
} from './main.js';

/* ---------- Zeichengruppen ---------- */

export const ZEICHENGRUPPEN = {
  gross: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  klein: 'abcdefghijklmnopqrstuvwxyz',
  zahlen: '0123456789',
  // Bewusst ohne Anführungszeichen, Backslash und Leerzeichen:
  // diese machen beim Eintippen oder in manchen Formularen oft Probleme.
  sonder: '!#$%&()*+,-./:;<=>?@[]^_{|}~'
};

/** Zeichen, die leicht verwechselt werden (I/l/1/|, O/o/0). */
export const AEHNLICHE_ZEICHEN = 'Il1|Oo0';

export const MIN_LAENGE = 8;
export const MAX_LAENGE = 128;

/**
 * Stellt die Zeichengruppen gemäss Optionen zusammen.
 * @param {{gross:boolean, klein:boolean, zahlen:boolean, sonder:boolean, aehnlichAusschliessen:boolean}} optionen
 * @returns {string[]} Liste der aktiven Gruppen (jede als String ihrer Zeichen)
 */
export function aktiveGruppen(optionen) {
  const gruppen = [];
  for (const name of Object.keys(ZEICHENGRUPPEN)) {
    if (!optionen[name]) continue;
    let zeichen = ZEICHENGRUPPEN[name];
    if (optionen.aehnlichAusschliessen) {
      zeichen = [...zeichen].filter((z) => !AEHNLICHE_ZEICHEN.includes(z)).join('');
    }
    if (zeichen.length > 0) gruppen.push(zeichen);
  }
  return gruppen;
}

/**
 * Erzeugt ein Passwort.
 * @param {number} laenge Anzahl Zeichen (8–128)
 * @param {object} optionen siehe aktiveGruppen()
 * @returns {string} das Passwort, oder '' wenn keine Gruppe gewählt ist
 */
export function erzeugePasswort(laenge, optionen) {
  const gruppen = aktiveGruppen(optionen);
  if (gruppen.length === 0) return '';

  const vorrat = gruppen.join('');
  const zeichen = new Array(laenge);

  // Ziehen, bis jede gewählte Gruppe mindestens einmal vorkommt.
  // Bei mindestens 8 Zeichen und höchstens 4 Gruppen klappt das fast immer
  // nach wenigen Versuchen.
  for (;;) {
    for (let i = 0; i < laenge; i++) {
      zeichen[i] = vorrat[zufallsIndex(vorrat.length)];
    }
    const alleGruppenDabei = gruppen.every((gruppe) =>
      zeichen.some((z) => gruppe.includes(z))
    );
    if (alleGruppenDabei) {
      const passwort = zeichen.join('');
      zeichen.fill(''); // Zwischenspeicher leeren
      return passwort;
    }
  }
}

/**
 * Berechnet die Entropie in Bit, also log2(Anzahl möglicher Passwörter).
 *
 * Ohne Mindestanforderung wären es laenge × log2(Vorrat).
 * Weil jede Gruppe vorkommen muss, gibt es etwas weniger gültige Passwörter.
 * Der Anteil gültiger Passwörter wird mit dem Inklusions-Exklusions-Prinzip
 * berechnet: Summe über alle Teilmengen S der Gruppen von
 * (−1)^|S| × ((Vorrat − Grösse(S)) / Vorrat)^laenge.
 *
 * @param {number} laenge
 * @param {string[]} gruppen
 * @returns {number} Entropie in Bit
 */
export function berechneEntropie(laenge, gruppen) {
  const vorrat = gruppen.reduce((summe, g) => summe + g.length, 0);
  if (vorrat === 0) return 0;

  let anteilGueltig = 0;
  const anzahlTeilmengen = 1 << gruppen.length;
  for (let maske = 0; maske < anzahlTeilmengen; maske++) {
    let fehlend = 0; // Zeichen der Gruppen in S (die "fehlen" sollen)
    let anzahl = 0;
    for (let i = 0; i < gruppen.length; i++) {
      if (maske & (1 << i)) {
        fehlend += gruppen[i].length;
        anzahl++;
      }
    }
    const vorzeichen = anzahl % 2 === 0 ? 1 : -1;
    anteilGueltig += vorzeichen * ((vorrat - fehlend) / vorrat) ** laenge;
  }

  return laenge * Math.log2(vorrat) + Math.log2(anteilGueltig);
}

/* =========================================================
   Verbindung mit der Seite
   ========================================================= */

function initialisiere() {
  const el = {
    ausgabe: document.getElementById('pw-ausgabe'),
    staerke: document.getElementById('pw-staerke'),
    kennwert: document.getElementById('pw-kennwert'),
    neu: document.getElementById('pw-neu'),
    kopieren: document.getElementById('pw-kopieren'),
    laenge: document.getElementById('pw-laenge'),
    laengeWert: document.getElementById('pw-laenge-wert'),
    gross: document.getElementById('pw-gross'),
    klein: document.getElementById('pw-klein'),
    zahlen: document.getElementById('pw-zahlen'),
    sonder: document.getElementById('pw-sonder'),
    aehnlich: document.getElementById('pw-aehnlich'),
    meldung: document.getElementById('pw-meldung')
  };
  if (!el.ausgabe) return; // Panel nicht vorhanden

  /** Liest die aktuellen Einstellungen aus dem Formular. */
  function leseOptionen() {
    return {
      gross: el.gross.checked,
      klein: el.klein.checked,
      zahlen: el.zahlen.checked,
      sonder: el.sonder.checked,
      aehnlichAusschliessen: el.aehnlich.checked
    };
  }

  // Das zuletzt erzeugte Passwort (nur im Arbeitsspeicher, für den Kopieren-Knopf)
  let aktuellesPasswort = '';

  /**
   * Erzeugt ein neues Passwort und aktualisiert die Anzeige.
   * @param {{effekt?: boolean}|Event} [einstellung] effekt: true = Zeichen "rattern" kurz durch
   */
  function generieren(einstellung) {
    const effekt = einstellung?.effekt === true;
    const laenge = Number(el.laenge.value);
    el.laengeWert.textContent = String(laenge);

    const optionen = leseOptionen();
    const gruppen = aktiveGruppen(optionen);

    if (gruppen.length === 0) {
      // Keine Zeichengruppe gewählt: freundlich darauf hinweisen
      aktuellesPasswort = '';
      zeigeErgebnisText(el.ausgabe, 'Kein Passwort möglich');
      el.ausgabe.classList.add('ergebnis-leer');
      el.meldung.textContent = 'Bitte wähle mindestens eine Zeichengruppe aus (z. B. Kleinbuchstaben).';
      el.meldung.hidden = false;
      el.kopieren.disabled = true;
      zeigeStaerke(el.staerke, null);
      el.kennwert.textContent = '';
      return;
    }

    el.meldung.hidden = true;
    el.kopieren.disabled = false;
    el.ausgabe.classList.remove('ergebnis-leer');
    aktuellesPasswort = erzeugePasswort(laenge, optionen);
    zeigeErgebnisText(el.ausgabe, aktuellesPasswort, { effekt });

    // Stärke aus der Entropie: Bei zufällig erzeugten Passwörtern ist das
    // die ehrlichste Masszahl (zxcvbn ist für menschengemachte Passwörter gedacht).
    const bits = berechneEntropie(laenge, gruppen);
    const vorrat = gruppen.reduce((summe, g) => summe + g.length, 0);
    zeigeStaerke(el.staerke, stufeAusBits(bits), `${formatiereZahl(bits)} Bit Entropie`);
    el.kennwert.textContent =
      `${laenge} Zeichen aus einem Vorrat von ${vorrat} verschiedenen Zeichen.`;
  }

  // Bei jeder Änderung sofort ein neues Passwort erzeugen
  el.laenge.addEventListener('input', generieren);
  for (const feld of [el.gross, el.klein, el.zahlen, el.sonder, el.aehnlich]) {
    feld.addEventListener('change', generieren);
  }

  el.neu.addEventListener('click', () => {
    generieren({ effekt: true });
    ansagen('Neues Passwort erstellt.');
  });

  el.kopieren.addEventListener('click', () => {
    if (!aktuellesPasswort) return;
    kopiereText(aktuellesPasswort, el.kopieren);
  });

  generieren({ effekt: true });
}

initialisiere();
