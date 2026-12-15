/**
 * pin.js – PIN-Generator
 *
 * Erzeugt zufällige PINs (nur Ziffern) mit crypto.getRandomValues().
 * Leicht zu erratende PINs werden verworfen und neu gezogen:
 *  - alle Ziffern gleich (0000, 111111)
 *  - auf- oder absteigende Folgen (1234, 98765, auch 2468 oder 7890)
 *  - sich wiederholende Muster (1212, 123123)
 *  - Jahreszahlen 1900–2099 bei 4-stelligen PINs
 *  - Datumsformate (TTMM, MMTT, TTMMJJ, …)
 *  - eine kleine Liste besonders häufiger PINs
 */

import { zufallsIndex, kopiereText, formatiereZahl, ansagen, zeigeErgebnisText } from './main.js';

export const MIN_LAENGE = 4;
export const MAX_LAENGE = 12;
export const MAX_ANZAHL = 10;

/**
 * Die 25 häufigsten 4-stelligen PINs laut der Liste
 * "four-digit-pin-codes-sorted-by-frequency-withcount.csv" aus SecLists
 * (Daniel Miessler, MIT-Lizenz), ergänzt durch eine kleine, von Hand
 * gewählte Auswahl typischer 6-stelliger Tastenmuster (Ziffernblock).
 * Viele weitere unsichere PINs werden zusätzlich durch die Regeln unten erkannt.
 */
const HAEUFIGE_PINS = new Set([
  // 4-stellig (SecLists, Top 25)
  '1234', '1111', '0000', '1212', '7777', '1004', '2000', '4444', '2222', '6969',
  '9999', '3333', '5555', '6666', '1122', '1313', '8888', '2001', '4321', '1010',
  '0909', '2580', '0007', '1818', '1230',
  // 6-stellig: typische Muster auf dem Ziffernblock (von Hand gewählt)
  '112233', '147258', '258369', '159753', '789456', '147852', '963852', '321654',
  '102030', '696969', '123321', '520520'
]);

/* ---------- Hilfsfunktionen für Datumsprüfungen ---------- */

const istTag = (text) => { const t = Number(text); return t >= 1 && t <= 31; };
const istMonat = (text) => { const m = Number(text); return m >= 1 && m <= 12; };
const istJahr = (text) => { const j = Number(text); return j >= 1900 && j <= 2099; };

/** Sieht die PIN wie ein Datum aus? (Gängige Formate je nach Länge.) */
function istDatum(pin) {
  const t = (von, bis) => pin.slice(von, bis);
  switch (pin.length) {
    case 4:
      return (istTag(t(0, 2)) && istMonat(t(2, 4)))   // TTMM, z. B. 2412
          || (istMonat(t(0, 2)) && istTag(t(2, 4)));  // MMTT, z. B. 1224
    case 6:
      return (istTag(t(0, 2)) && istMonat(t(2, 4)))   // TTMMJJ, z. B. 241299
          || (istMonat(t(0, 2)) && istTag(t(2, 4)))   // MMTTJJ
          || (istMonat(t(2, 4)) && istTag(t(4, 6)))   // JJMMTT
          || (istMonat(t(0, 2)) && istJahr(t(2, 6))); // MMJJJJ, z. B. 041987
    case 8:
      return (istTag(t(0, 2)) && istMonat(t(2, 4)) && istJahr(t(4, 8)))   // TTMMJJJJ
          || (istMonat(t(0, 2)) && istTag(t(2, 4)) && istJahr(t(4, 8)))   // MMTTJJJJ
          || (istJahr(t(0, 4)) && istMonat(t(4, 6)) && istTag(t(6, 8)));  // JJJJMMTT
    default:
      return false;
  }
}

/**
 * Gleichmässige Zahlenfolge: Der Abstand zwischen zwei Ziffern ist immer gleich
 * (modulo 10). Erkennt 1234, 9876, 7890, 2468, 1357 und auch 0000 (Abstand 0).
 */
function istFolge(pin) {
  const abstand = (Number(pin[1]) - Number(pin[0]) + 10) % 10;
  for (let i = 2; i < pin.length; i++) {
    if ((Number(pin[i]) - Number(pin[i - 1]) + 10) % 10 !== abstand) return false;
  }
  return true;
}

/**
 * Wiederholtes Muster: Die PIN besteht aus einem kürzeren Block, der sich
 * wiederholt, z. B. 1212, 123123, 45454 oder 1231231.
 */
function istWiederholung(pin) {
  for (let periode = 1; periode <= pin.length / 2; periode++) {
    let passt = true;
    for (let i = periode; i < pin.length; i++) {
      if (pin[i] !== pin[i - periode]) { passt = false; break; }
    }
    if (passt) return true;
  }
  return false;
}

/**
 * Prüft, ob eine PIN unsicher ist.
 * @param {string} pin nur Ziffern
 * @returns {string|null} Grund, falls unsicher, sonst null
 */
export function unsichererGrund(pin) {
  if (/^(\d)\1*$/.test(pin)) return 'alle Ziffern gleich';
  if (istFolge(pin)) return 'Zahlenfolge';
  if (istWiederholung(pin)) return 'wiederholtes Muster';
  if (pin.length === 4 && istJahr(pin)) return 'Jahreszahl';
  if (istDatum(pin)) return 'Datum';
  if (HAEUFIGE_PINS.has(pin)) return 'häufig verwendete PIN';
  return null;
}

/** Zieht eine beliebige PIN der gewünschten Länge (ohne Prüfung). */
function ziehePin(laenge) {
  let pin = '';
  for (let i = 0; i < laenge; i++) {
    pin += String(zufallsIndex(10));
  }
  return pin;
}

/**
 * Erzeugt eine oder mehrere sichere PINs (ohne Doppelte).
 * @param {number} laenge 4–12
 * @param {number} anzahl 1–10
 * @returns {string[]}
 */
export function erzeugePins(laenge, anzahl) {
  const pins = [];
  while (pins.length < anzahl) {
    const pin = ziehePin(laenge);
    // Unsichere oder doppelte PINs verwerfen und neu ziehen
    if (unsichererGrund(pin) === null && !pins.includes(pin)) {
      pins.push(pin);
    }
  }
  return pins;
}

/* =========================================================
   Verbindung mit der Seite
   ========================================================= */

function initialisiere() {
  const el = {
    titel: document.getElementById('pin-ausgabe-titel'),
    ausgabe: document.getElementById('pin-ausgabe'),
    kennwert: document.getElementById('pin-kennwert'),
    neu: document.getElementById('pin-neu'),
    kopieren: document.getElementById('pin-kopieren'),
    laenge: document.getElementById('pin-laenge'),
    laengeWert: document.getElementById('pin-laenge-wert'),
    anzahl: document.getElementById('pin-anzahl'),
    anzahlWert: document.getElementById('pin-anzahl-wert')
  };
  if (!el.ausgabe) return;

  let aktuellePins = [];

  /** @param {{effekt?: boolean}|Event} [einstellung] effekt: true = Ziffern "rattern" kurz durch */
  function generieren(einstellung) {
    const effekt = einstellung?.effekt === true;
    const laenge = Number(el.laenge.value);
    const anzahl = Number(el.anzahl.value);
    el.laengeWert.textContent = String(laenge);
    el.anzahlWert.textContent = String(anzahl);

    aktuellePins = erzeugePins(laenge, anzahl);

    // Anzeige: eine PIN direkt, mehrere als Liste
    zeigeErgebnisText(el.ausgabe, '');
    if (anzahl === 1) {
      el.titel.textContent = 'Deine neue PIN';
      zeigeErgebnisText(el.ausgabe, aktuellePins[0], { effekt });
    } else {
      el.titel.textContent = 'Deine neuen PINs';
      const liste = document.createElement('ul');
      liste.className = 'pin-liste';
      for (const pin of aktuellePins) {
        const punkt = document.createElement('li');
        punkt.textContent = pin;
        liste.append(punkt);
      }
      el.ausgabe.append(liste);
    }

    el.kennwert.textContent =
      `Mögliche Kombinationen bei ${laenge} Ziffern: ${formatiereZahl(10 ** laenge)}. ` +
      'Unsichere Muster sind davon ausgeschlossen.';
  }

  el.laenge.addEventListener('input', generieren);
  el.anzahl.addEventListener('input', generieren);

  el.neu.addEventListener('click', () => {
    generieren({ effekt: true });
    ansagen(aktuellePins.length === 1 ? 'Neue PIN erstellt.' : 'Neue PINs erstellt.');
  });

  el.kopieren.addEventListener('click', () => {
    // Mehrere PINs werden zeilenweise kopiert
    kopiereText(aktuellePins.join('\n'), el.kopieren);
  });

  generieren();
}

initialisiere();
