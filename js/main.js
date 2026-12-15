/**
 * main.js – Gemeinsame Grundfunktionen des Passwortinators
 *
 * Enthält:
 *  - sichere Zufallsfunktionen (nur crypto.getRandomValues, mit Rejection Sampling)
 *  - Kopieren in die Zwischenablage mit kurzer Bestätigung
 *  - Stärkeanzeige (Herzen + Text)
 *  - Tab-Navigation (Tastatur, ARIA, Adresse mit #anker)
 *  - Hell-/Dunkelmodus
 *
 * Die anderen Module (generator.js, passphrase.js, pin.js, checker.js)
 * importieren die Hilfsfunktionen von hier.
 *
 * WICHTIG: Math.random() wird nirgends verwendet (siehe CLAUDE.md).
 */

/* =========================================================
   1. Sicherer Zufall
   ========================================================= */

const ZWEI_HOCH_32 = 0x100000000; // 2^32, Anzahl möglicher Werte eines Uint32

/**
 * Liefert eine gleichverteilte, kryptografisch sichere Zufallszahl
 * im Bereich 0 … max-1.
 *
 * Rejection Sampling gegen Modulo-Bias:
 * Ein Uint32 hat 2^32 mögliche Werte. Ist 2^32 kein Vielfaches von max,
 * kämen kleine Ergebnisse bei "wert % max" etwas häufiger vor.
 * Deshalb werden Werte oberhalb des grössten Vielfachen von max verworfen
 * und neu gezogen. Die Wahrscheinlichkeit dafür ist immer kleiner als 50 %.
 *
 * @param {number} max Anzahl möglicher Ergebnisse (1 … 2^32)
 * @returns {number} ganze Zahl von 0 bis max-1
 */
export function zufallsIndex(max) {
  if (!Number.isInteger(max) || max < 1 || max > ZWEI_HOCH_32) {
    throw new RangeError('zufallsIndex: max muss eine ganze Zahl zwischen 1 und 2^32 sein.');
  }
  // Grösstes Vielfaches von max, das noch in 2^32 passt
  const grenze = ZWEI_HOCH_32 - (ZWEI_HOCH_32 % max);
  const puffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(puffer);
    if (puffer[0] < grenze) {
      return puffer[0] % max;
    }
    // Wert liegt im "Rest" – verwerfen und neu ziehen
  }
}

/**
 * Wählt ein zufälliges Element aus einem Array oder String.
 * @param {ArrayLike} liste
 */
export function zufallsElement(liste) {
  return liste[zufallsIndex(liste.length)];
}

/**
 * Mischt ein Array an Ort und Stelle (Fisher-Yates mit sicherem Zufall).
 * @param {Array} liste
 * @returns {Array} dieselbe, gemischte Liste
 */
export function mischen(liste) {
  for (let i = liste.length - 1; i > 0; i--) {
    const j = zufallsIndex(i + 1);
    [liste[i], liste[j]] = [liste[j], liste[i]];
  }
  return liste;
}

/* =========================================================
   2. Kleine Helfer
   ========================================================= */

/**
 * Formatiert eine Zahl nach Schweizer Art (z. B. 1’000’000).
 * @param {number} zahl
 * @param {number} [nachkomma=0] Anzahl Nachkommastellen
 */
export function formatiereZahl(zahl, nachkomma = 0) {
  return zahl.toLocaleString('de-CH', {
    minimumFractionDigits: nachkomma,
    maximumFractionDigits: nachkomma
  });
}

/**
 * Teilt Screenreadern eine kurze Meldung mit (über eine aria-live-Region).
 * @param {string} text
 */
export function ansagen(text) {
  const region = document.getElementById('ansage');
  if (!region) return;
  // Kurz leeren, damit dieselbe Meldung auch zweimal hintereinander angesagt wird
  region.textContent = '';
  setTimeout(() => { region.textContent = text; }, 50);
}

/* =========================================================
   2b. Ergebnis anzeigen (mit "Würfeln" der Zeichen)
   ========================================================= */

const BEWEGUNG_REDUZIERT = window.matchMedia('(prefers-reduced-motion: reduce)');
const laufendeEffekte = new WeakMap(); // Element -> laufender Intervall-Timer

/**
 * Schreibt ein Ergebnis (Passwort, Passphrase, PIN) in ein Element.
 * Mit { effekt: true } werden die Zeichen kurz "gewürfelt" und bleiben dann
 * von links nach rechts stehen – wie bei einem Spielautomaten.
 * Der Effekt dauert höchstens etwa 0.8 Sekunden und entfällt, wenn im
 * Betriebssystem "Bewegung reduzieren" eingeschaltet ist.
 *
 * Wichtig: Während des Effekts steht im Element kurz zufälliger Text.
 * Zum Kopieren deshalb immer den echten Wert verwenden, nicht textContent.
 *
 * @param {HTMLElement} element
 * @param {string} text
 * @param {{effekt?: boolean}} [optionen]
 */
export function zeigeErgebnisText(element, text, { effekt = false } = {}) {
  clearInterval(laufendeEffekte.get(element));
  laufendeEffekte.delete(element);
  element.textContent = text;

  if (!effekt || BEWEGUNG_REDUZIERT.matches) return;
  const zeichen = Array.from(text);
  // Zufällige Zwischenzeichen stammen aus dem Ergebnis selbst
  // (bei einer PIN also nur Ziffern). Leerzeichen bleiben stehen.
  const vorrat = zeichen.filter((z) => z.trim() !== '');
  if (vorrat.length === 0) return;

  let schritt = 0;
  const timer = setInterval(() => {
    schritt++;
    let fertig = true;
    const anzeige = zeichen.map((z, i) => {
      const ende = 3 + Math.floor((i * 18) / zeichen.length);
      if (schritt >= ende || z.trim() === '') return z;
      fertig = false;
      return zufallsElement(vorrat);
    });
    element.textContent = anzeige.join('');
    if (fertig) {
      clearInterval(timer);
      laufendeEffekte.delete(element);
      element.textContent = text;
    }
  }, 35);
  laufendeEffekte.set(element, timer);
}

/* =========================================================
   3. Kopieren in die Zwischenablage
   ========================================================= */

/**
 * Kopiert Text in die Zwischenablage und zeigt am Knopf kurz "Kopiert!" an.
 * Der Text wird dabei nirgends gespeichert.
 *
 * @param {string} text   zu kopierender Text
 * @param {HTMLButtonElement} knopf  Knopf, der die Bestätigung anzeigt
 */
export async function kopiereText(text, knopf) {
  if (!text) return;
  let erfolgreich = false;

  try {
    // Moderne Zwischenablage-API (nur in sicherem Kontext: https oder localhost)
    await navigator.clipboard.writeText(text);
    erfolgreich = true;
  } catch {
    // Ersatzweg für ältere Browser: kurz ein unsichtbares Textfeld verwenden
    const feld = document.createElement('textarea');
    feld.value = text;
    feld.setAttribute('readonly', '');
    feld.className = 'nur-screenreader';
    document.body.appendChild(feld);
    feld.select();
    try {
      erfolgreich = document.execCommand('copy');
    } catch {
      erfolgreich = false;
    }
    feld.value = '';
    feld.remove();
  }

  zeigeKopierBestaetigung(knopf, erfolgreich);
}

/** Zeigt für zwei Sekunden "Kopiert!" (oder eine Fehlermeldung) am Knopf. */
function zeigeKopierBestaetigung(knopf, erfolgreich) {
  if (!knopf) return;
  if (!knopf.dataset.originalText) {
    knopf.dataset.originalText = knopf.textContent;
  }
  knopf.textContent = erfolgreich ? 'Kopiert ✓' : 'Kopieren nicht möglich';
  ansagen(erfolgreich ? 'In die Zwischenablage kopiert.' : 'Kopieren war leider nicht möglich. Bitte markiere den Text und kopiere ihn von Hand.');

  clearTimeout(Number(knopf.dataset.timer));
  knopf.dataset.timer = String(setTimeout(() => {
    knopf.textContent = knopf.dataset.originalText;
  }, 2000));
}

/* =========================================================
   4. Stärkeanzeige
   ========================================================= */

/** Bezeichnungen der fünf Stufen (gleich wie die Punktzahl 0–4 von zxcvbn). */
export const STUFEN_TEXT = ['Sehr schwach', 'Schwach', 'Mittel', 'Stark', 'Sehr stark'];

/**
 * Ordnet einer Entropie in Bit eine Stufe von 0 bis 4 zu.
 * Grenzen: unter 30 Bit sehr schwach, unter 45 schwach, unter 60 mittel,
 * unter 100 stark, ab 100 Bit sehr stark.
 *
 * "Sehr stark" (und damit der Erfolg) gibt es also erst ab 100 Bit – z. B. ab
 * 16 zufälligen Zeichen aus allen Zeichenarten oder 8 zufälligen Wörtern.
 * Gerechnet wird mit dem gerundeten Wert, damit Anzeige ("100 Bit") und Stufe
 * immer zusammenpassen.
 * @param {number} bits
 */
export function stufeAusBits(bits) {
  const gerundet = Math.round(bits);
  if (gerundet < 30) return 0;
  if (gerundet < 45) return 1;
  if (gerundet < 60) return 2;
  if (gerundet < 100) return 3;
  return 4;
}

/** Anzahl Herzen in der Stärkeanzeige (eines pro Stufe 0–4). */
const ANZAHL_HERZEN = 5;

/**
 * Aktualisiert eine Stärkeanzeige im Videospiel-Stil.
 * Erwartete Struktur:
 *   <div class="staerke"><div class="staerke-herzen"></div><p class="staerke-text"></p></div>
 *
 * Die Stärke wird als "Leben" gezeigt: Stufe 0 = 1 volles Herz, Stufe 4 = 5 volle Herzen.
 * Die Herzen sind nur Dekoration (aria-hidden); der Text sagt dasselbe in Worten.
 * Bei Stufe 4 blendet das CSS zusätzlich einen "Erfolg" ein.
 *
 * @param {HTMLElement} element  das .staerke-Element
 * @param {number|null} stufe    0–4, oder null zum Zurücksetzen
 * @param {string} [zusatz]      zusätzlicher Text hinter der Bewertung
 */
export function zeigeStaerke(element, stufe, zusatz = '') {
  if (!element) return;
  const herzen = element.querySelector('.staerke-herzen');
  const text = element.querySelector('.staerke-text');

  // Die fünf Herzen beim ersten Aufruf anlegen
  if (herzen && herzen.children.length === 0) {
    for (let i = 0; i < ANZAHL_HERZEN; i++) {
      const herz = document.createElement('span');
      herz.className = 'herz';
      herzen.append(herz);
    }
  }

  if (stufe === null || stufe === undefined) {
    element.removeAttribute('data-stufe');
    text.textContent = '';
    return;
  }

  element.dataset.stufe = String(stufe);
  if (herzen) {
    Array.from(herzen.children).forEach((herz, i) => {
      herz.classList.toggle('voll', i <= stufe);
    });
  }

  text.textContent = '';
  const fett = document.createElement('strong');
  fett.textContent = `Stärke: ${STUFEN_TEXT[stufe]}`;
  text.append(fett);
  if (zusatz) {
    text.append(` – ${zusatz}`);
  }
}

/* =========================================================
   5. Tabs
   ========================================================= */

/**
 * Richtet die Tab-Navigation ein:
 *  - Klick oder Pfeiltasten wechseln den Tab
 *  - Pos1/Ende springen zum ersten/letzten Tab
 *  - die Adresse bekommt einen Anker (#passwort, #pin, …), damit man Links teilen kann
 *  - beim Wechsel wird das Ereignis "passwortinator:tab" ausgelöst
 */
function initialisiereTabs() {
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  if (tabs.length === 0) return;

  // Name eines Tabs aus seiner ID: "tab-passwort" -> "passwort"
  const nameVon = (tab) => tab.id.replace(/^tab-/, '');

  function aktiviere(tab, { fokus = false, adresse = true } = {}) {
    for (const t of tabs) {
      const aktiv = t === tab;
      t.setAttribute('aria-selected', String(aktiv));
      t.tabIndex = aktiv ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !aktiv;
    }
    if (fokus) tab.focus();
    if (adresse) {
      // replaceState statt location.hash, damit die Seite nicht springt
      history.replaceState(null, '', `#${nameVon(tab)}`);
    }
    document.dispatchEvent(new CustomEvent('passwortinator:tab', { detail: { tab: nameVon(tab) } }));
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => aktiviere(tab));

    tab.addEventListener('keydown', (ereignis) => {
      const index = tabs.indexOf(tab);
      let ziel = null;
      switch (ereignis.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          ziel = tabs[(index + 1) % tabs.length];
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          ziel = tabs[(index - 1 + tabs.length) % tabs.length];
          break;
        case 'Home':
          ziel = tabs[0];
          break;
        case 'End':
          ziel = tabs[tabs.length - 1];
          break;
        default:
          return;
      }
      ereignis.preventDefault();
      aktiviere(ziel, { fokus: true });
    });
  }

  // Start-Tab aus der Adresse lesen (z. B. .../passwortinator/#pin)
  function tabAusAdresse() {
    const name = decodeURIComponent(location.hash.replace(/^#/, ''));
    return tabs.find((t) => nameVon(t) === name) || null;
  }

  const startTab = tabAusAdresse() || tabs[0];
  aktiviere(startTab, { adresse: Boolean(tabAusAdresse()) });

  // Wenn jemand den Anker von Hand ändert oder einen internen Link anklickt
  // (z. B. von einer anderen Seite): Tab wechseln und den Fokus auf den Tab setzen,
  // damit man mit der Tastatur nicht "im Nichts" landet.
  window.addEventListener('hashchange', () => {
    const tab = tabAusAdresse();
    if (tab) aktiviere(tab, { adresse: false, fokus: true });
  });
}

/* =========================================================
   6. Hell-/Dunkelmodus
   ========================================================= */

// Nur diese eine Einstellung wird im Browser gespeichert (keine persönlichen Daten).
const THEME_SCHLUESSEL = 'passwortinator-theme';

/** Liest die gespeicherte Wahl; Fehler (z. B. gesperrter Speicher) werden ignoriert. */
function gespeichertesTheme() {
  try {
    const wert = localStorage.getItem(THEME_SCHLUESSEL);
    return wert === 'dark' || wert === 'light' ? wert : null;
  } catch {
    return null;
  }
}

function speichereTheme(wert) {
  try {
    localStorage.setItem(THEME_SCHLUESSEL, wert);
  } catch {
    // Speichern nicht möglich (z. B. privater Modus) – dann gilt die Wahl nur für diesen Besuch
  }
}

/** Ist im Moment der Dunkelmodus aktiv (gewählt oder vom System)? */
function istDunkel() {
  const gewaehlt = document.documentElement.dataset.theme;
  if (gewaehlt) return gewaehlt === 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function initialisiereTheme() {
  const knopf = document.getElementById('theme-umschalter');
  const gespeichert = gespeichertesTheme();
  if (gespeichert) {
    document.documentElement.dataset.theme = gespeichert;
  }

  // Umschalter-Zustand setzen: Der Name bleibt immer "Dunkelmodus",
  // aria-pressed sagt, ob er eingeschaltet ist (Standard-Muster für Umschalter).
  // Das Symbol zeigt, wohin ein Klick wechselt: Mond = dunkel, Sonne = hell.
  // Welches der beiden Pixel-Symbole sichtbar ist, regelt das CSS über aria-pressed.
  function aktualisiereKnopf() {
    if (!knopf) return;
    knopf.setAttribute('aria-pressed', String(istDunkel()));
  }

  aktualisiereKnopf();

  if (knopf) {
    knopf.addEventListener('click', () => {
      const neu = istDunkel() ? 'light' : 'dark';
      document.documentElement.dataset.theme = neu;
      speichereTheme(neu);
      aktualisiereKnopf();
    });
  }

  // Ändert sich die Systemeinstellung, Knopf anpassen (falls nichts gewählt wurde)
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aktualisiereKnopf);
}

/* =========================================================
   7. Start
   ========================================================= */

// Module werden vor DOMContentLoaded ausgeführt. So haben alle anderen Module
// ihre Ereignis-Listener bereits registriert, wenn der erste Tab aktiviert wird.
document.addEventListener('DOMContentLoaded', () => {
  initialisiereTheme();
  initialisiereTabs();
});
