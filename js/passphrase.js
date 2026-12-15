/**
 * passphrase.js – Passphrasen-Generator (Diceware-Prinzip)
 *
 * Wählt zufällig Wörter aus einer Wortliste. Statt mit Würfeln wird
 * crypto.getRandomValues() verwendet (über zufallsIndex() aus main.js).
 *
 * Die Wortlisten liegen als Textdateien in data/ (ein Wort pro Zeile)
 * und werden erst geladen, wenn der Tab "Passphrase" geöffnet wird.
 *
 * Entropie = Anzahl Wörter × log2(Listengrösse) + log2(100) für die angehängte Zahl.
 * Die Listengrösse wird aus der tatsächlich geladenen Liste berechnet.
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

/** Verfügbare Wortlisten (relative Pfade, damit es im Unterordner funktioniert). */
const WORTLISTEN = {
  de: { pfad: 'data/wordlist-de.txt', name: 'deutsche' },
  en: { pfad: 'data/wordlist-en.txt', name: 'englische' }
};

/**
 * Unter dieser Grösse gilt eine Liste als Platzhalter: Dann wird statt eines
 * Entropie-Werts ein deutlicher Hinweis angezeigt.
 */
export const MIN_LISTENGROESSE = 2000;

/** Angehängte Zahl: 0 bis 99, also 100 Möglichkeiten. */
const ZAHL_MOEGLICHKEITEN = 100;

/** Zwischenspeicher für bereits geladene Listen (nur Wörter, keine Passphrasen). */
const geladeneListen = new Map();

/**
 * Lädt eine Wortliste und bereinigt sie:
 * Leerzeichen am Rand entfernen, leere Zeilen und Kommentarzeilen (#) überspringen,
 * Duplikate entfernen.
 *
 * @param {string} sprache 'de' oder 'en'
 * @returns {Promise<string[]>}
 */
export function ladeWortliste(sprache) {
  if (geladeneListen.has(sprache)) return geladeneListen.get(sprache);

  const eintrag = WORTLISTEN[sprache];
  const versprechen = fetch(eintrag.pfad)
    .then((antwort) => {
      if (!antwort.ok) {
        throw new Error(`Die Datei ${eintrag.pfad} wurde nicht gefunden (Status ${antwort.status}).`);
      }
      return antwort.text();
    })
    .then((text) => {
      const woerter = new Set();
      for (const zeile of text.split(/\r?\n/)) {
        const wort = zeile.trim();
        if (wort && !wort.startsWith('#')) woerter.add(wort);
      }
      if (woerter.size === 0) {
        throw new Error(`Die Datei ${eintrag.pfad} ist leer.`);
      }
      return Array.from(woerter);
    });

  // Bei einem Fehler nicht zwischenspeichern, damit ein neuer Versuch möglich ist
  versprechen.catch(() => geladeneListen.delete(sprache));
  geladeneListen.set(sprache, versprechen);
  return versprechen;
}

/**
 * Erzeugt eine Passphrase.
 * @param {string[]} woerter Wortliste
 * @param {number} anzahl Anzahl Wörter (3–10)
 * @param {{trennzeichen:string, gross:boolean, zahl:boolean}} optionen
 * @returns {string}
 */
export function erzeugePassphrase(woerter, anzahl, optionen) {
  const teile = [];
  for (let i = 0; i < anzahl; i++) {
    let wort = woerter[zufallsIndex(woerter.length)];
    if (optionen.gross) {
      wort = wort.charAt(0).toLocaleUpperCase('de-CH') + wort.slice(1);
    }
    teile.push(wort);
  }
  if (optionen.zahl) {
    teile.push(String(zufallsIndex(ZAHL_MOEGLICHKEITEN)));
  }
  return teile.join(optionen.trennzeichen);
}

/**
 * Entropie in Bit.
 * Grossschreibung und Trennzeichen sind vorhersehbar und zählen deshalb nicht.
 * @param {number} anzahl Anzahl Wörter
 * @param {number} listengroesse Anzahl verschiedener Wörter in der Liste
 * @param {boolean} mitZahl ob eine Zahl (0–99) angehängt wird
 */
export function berechneEntropie(anzahl, listengroesse, mitZahl) {
  let bits = anzahl * Math.log2(listengroesse);
  if (mitZahl) bits += Math.log2(ZAHL_MOEGLICHKEITEN);
  return bits;
}

/* =========================================================
   Verbindung mit der Seite
   ========================================================= */

function initialisiere() {
  const el = {
    ausgabe: document.getElementById('pp-ausgabe'),
    staerke: document.getElementById('pp-staerke'),
    kennwert: document.getElementById('pp-kennwert'),
    meldung: document.getElementById('pp-meldung'),
    neu: document.getElementById('pp-neu'),
    kopieren: document.getElementById('pp-kopieren'),
    sprache: document.getElementById('pp-sprache'),
    anzahl: document.getElementById('pp-anzahl'),
    anzahlWert: document.getElementById('pp-anzahl-wert'),
    trennzeichen: document.getElementById('pp-trennzeichen'),
    gross: document.getElementById('pp-gross'),
    zahl: document.getElementById('pp-zahl')
  };
  if (!el.ausgabe) return;

  let aktuelleListe = null; // die gerade verwendete Wortliste
  let ladeNummer = 0;       // verhindert, dass eine langsame alte Anfrage eine neuere überschreibt
  let aktuellePassphrase = ''; // zuletzt erzeugte Passphrase (nur im Arbeitsspeicher, für den Kopieren-Knopf)

  /** Zeigt eine Meldung (oder versteckt sie bei leerem Text). */
  function zeigeMeldung(text, art = 'warnung') {
    el.meldung.className = `hinweis hinweis-${art}`;
    el.meldung.textContent = text;
    el.meldung.hidden = !text;
  }

  /** Setzt die Anzeige in einen "nicht verfügbar"-Zustand. */
  function zeigeLeer(text) {
    aktuellePassphrase = '';
    zeigeErgebnisText(el.ausgabe, text);
    el.ausgabe.classList.add('ergebnis-leer');
    el.neu.disabled = true;
    el.kopieren.disabled = true;
    zeigeStaerke(el.staerke, null);
    el.kennwert.textContent = '';
  }

  /** Lädt die gewählte Liste und erzeugt danach eine Passphrase. */
  async function ladeUndGeneriere() {
    const sprache = el.sprache.value;
    const nummer = ++ladeNummer;
    aktuelleListe = null;
    zeigeLeer('Wortliste wird geladen …');
    zeigeMeldung('');

    try {
      const liste = await ladeWortliste(sprache);
      if (nummer !== ladeNummer) return; // inzwischen wurde etwas anderes gewählt
      aktuelleListe = liste;
      el.neu.disabled = false;
      generieren({ effekt: true });
    } catch (fehler) {
      if (nummer !== ladeNummer) return;
      zeigeLeer('Keine Passphrase möglich');
      const datei = location.protocol === 'file:'
        ? ' Tipp: Die Seite muss über einen Webserver geöffnet werden (nicht per Doppelklick auf die Datei).'
        : ' Bitte lade die Seite neu oder wähle eine andere Sprache.';
      zeigeMeldung(`Die ${WORTLISTEN[sprache].name} Wortliste konnte leider nicht geladen werden.${datei}`, 'fehler');
      // Technische Details nur für Entwickler in der Konsole (enthält kein Passwort)
      console.warn('Wortliste nicht geladen:', fehler.message);
    }
  }

  /** Erzeugt eine neue Passphrase mit der aktuellen Liste. */
  /** @param {{effekt?: boolean}|Event} [einstellung] effekt: true = Zeichen "rattern" kurz durch */
  function generieren(einstellung) {
    const effekt = einstellung?.effekt === true;
    const anzahl = Number(el.anzahl.value);
    el.anzahlWert.textContent = String(anzahl);
    if (!aktuelleListe) return;

    const optionen = {
      trennzeichen: el.trennzeichen.value,
      gross: el.gross.checked,
      zahl: el.zahl.checked
    };

    el.ausgabe.classList.remove('ergebnis-leer');
    aktuellePassphrase = erzeugePassphrase(aktuelleListe, anzahl, optionen);
    zeigeErgebnisText(el.ausgabe, aktuellePassphrase, { effekt });
    el.kopieren.disabled = false;

    const groesse = aktuelleListe.length;

    if (groesse < MIN_LISTENGROESSE) {
      // Platzhalterliste: Kein Diceware-Wert, sondern ein deutlicher Hinweis
      zeigeStaerke(el.staerke, null);
      el.kennwert.textContent = '';
      zeigeMeldung(
        `Achtung: Es ist nur eine kleine Platzhalter-Wortliste mit ${formatiereZahl(groesse)} Wörtern geladen. ` +
        'Eine so erzeugte Passphrase ist NICHT so sicher wie eine echte Diceware-Passphrase. ' +
        'Bitte verwende vorerst den Passwort-Generator.',
        'warnung'
      );
      return;
    }

    zeigeMeldung('');
    const bits = berechneEntropie(anzahl, groesse, optionen.zahl);
    zeigeStaerke(el.staerke, stufeAusBits(bits), `${formatiereZahl(bits)} Bit Entropie`);
    el.kennwert.textContent =
      `${anzahl} Wörter aus einer Liste mit ${formatiereZahl(groesse)} Wörtern ` +
      `(${formatiereZahl(Math.log2(groesse), 1)} Bit pro Wort)` +
      (optionen.zahl ? ` plus eine Zahl (${formatiereZahl(Math.log2(ZAHL_MOEGLICHKEITEN), 1)} Bit).` : '.');
  }

  el.sprache.addEventListener('change', ladeUndGeneriere);
  el.anzahl.addEventListener('input', generieren);
  for (const feld of [el.trennzeichen, el.gross, el.zahl]) {
    feld.addEventListener('change', generieren);
  }

  el.neu.addEventListener('click', () => {
    generieren({ effekt: true });
    ansagen('Neue Passphrase erstellt.');
  });

  el.kopieren.addEventListener('click', () => {
    if (!aktuellePassphrase) return;
    kopiereText(aktuellePassphrase, el.kopieren);
  });

  // Die Liste erst laden, wenn der Tab zum ersten Mal geöffnet wird
  let gestartet = false;
  document.addEventListener('passwortinator:tab', (ereignis) => {
    if (ereignis.detail.tab === 'passphrase' && !gestartet) {
      gestartet = true;
      ladeUndGeneriere();
    }
  });
}

initialisiere();
