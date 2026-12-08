/**
 * checker.js – Passwort-Prüfer
 *
 * 1. Stärkebewertung mit zxcvbn-ts (lokal in js/vendor/zxcvbn-ts/),
 *    mit deutschen und englischen Wörterbüchern und eigener deutscher Übersetzung.
 * 2. Abgleich mit der lokalen Liste der 10'000 häufigsten Passwörter
 *    (data/common-passwords.txt). Treffer stufen die Bewertung herunter.
 * 3. Leak-Prüfung über die Pwned Passwords API von "Have I Been Pwned"
 *    mit k-Anonymität – nur auf Knopfdruck.
 *
 * DATENSCHUTZ: Das eingegebene Passwort wird nicht gespeichert, nicht geloggt
 * und nie im Klartext gesendet. Bei der Leak-Prüfung verlassen nur die ersten
 * 5 Zeichen des SHA-1-Hashes das Gerät.
 */

import { zeigeStaerke, formatiereZahl, STUFEN_TEXT } from './main.js';

/* =========================================================
   Konfiguration
   ========================================================= */

/** Browser-Dateien von zxcvbn-ts (relative Pfade, Reihenfolge wichtig: core zuerst). */
const ZXCVBN_DATEIEN = [
  'js/vendor/zxcvbn-ts/core.js',
  'js/vendor/zxcvbn-ts/language-common.js',
  'js/vendor/zxcvbn-ts/language-de.js',
  'js/vendor/zxcvbn-ts/language-en.js'
];

const LISTE_PFAD = 'data/common-passwords.txt';

/** Unter dieser Grösse gilt die Passwortliste als Platzhalter. */
const MIN_LISTENGROESSE = 5000;

const HIBP_URL = 'https://api.pwnedpasswords.com/range/';

/**
 * Eigene deutsche Übersetzung der zxcvbn-Hinweise
 * (Schweizer Schreibweise, Du-Form, einfache Sprache).
 * Das deutsche Sprachpaket enthält zwar auch Übersetzungen, verwendet aber "ß"
 * und die Sie-Form.
 */
const UEBERSETZUNG = {
  warnings: {
    straightRow: 'Gerade Tastenreihen auf der Tastatur (z. B. «asdf») sind leicht zu erraten.',
    keyPattern: 'Kurze Tastaturmuster sind leicht zu erraten.',
    simpleRepeat: 'Wiederholte Zeichen wie «aaa» sind leicht zu erraten.',
    extendedRepeat: 'Wiederholte Muster wie «abcabcabc» sind leicht zu erraten.',
    sequences: 'Einfache Zeichenfolgen wie «abc» oder «123» sind leicht zu erraten.',
    recentYears: 'Jahreszahlen der letzten Jahre sind leicht zu erraten.',
    dates: 'Ein Datum ist leicht zu erraten.',
    topTen: 'Dieses Passwort gehört zu den meistverwendeten überhaupt.',
    topHundred: 'Dieses Passwort wird sehr häufig verwendet.',
    common: 'Dieses Passwort wird häufig verwendet.',
    similarToCommon: 'Dieses Passwort ist einem häufig verwendeten Passwort sehr ähnlich.',
    wordByItself: 'Ein einzelnes Wort ist leicht zu erraten.',
    namesByThemselves: 'Einzelne Vor- oder Nachnamen sind leicht zu erraten.',
    commonNames: 'Häufige Vor- und Nachnamen sind leicht zu erraten.',
    userInputs: 'Das Passwort sollte keine persönlichen Angaben enthalten.',
    pwned: 'Dieses Passwort ist in einem Datenleak im Internet aufgetaucht.'
  },
  suggestions: {
    l33t: 'Vorhersehbare Ersetzungen wie «@» statt «a» machen ein Passwort kaum sicherer.',
    reverseWords: 'Rückwärts geschriebene Wörter sind kaum sicherer als normale.',
    allUppercase: 'Schreib einige, aber nicht alle Buchstaben gross.',
    capitalization: 'Schreib nicht nur den ersten Buchstaben gross.',
    dates: 'Verwende keine Daten, die mit dir zu tun haben (z. B. deinen Geburtstag).',
    recentYears: 'Verwende keine Jahreszahlen der letzten Jahre.',
    associatedYears: 'Verwende keine Jahreszahlen, die mit dir zu tun haben.',
    sequences: 'Vermeide einfache Zeichenfolgen wie «abc» oder «123».',
    repeated: 'Vermeide wiederholte Wörter und Zeichen.',
    longerKeyboardPattern: 'Vermeide Tastaturmuster – oder mach sie lang und wechsle mehrmals die Richtung.',
    anotherWord: 'Füge weitere, weniger gebräuchliche Wörter hinzu.',
    useWords: 'Verwende mehrere zufällige Wörter, aber keine bekannten Redewendungen.',
    noNeed: 'Ein starkes Passwort braucht nicht unbedingt Sonderzeichen, Zahlen oder Grossbuchstaben – Länge ist wichtiger.',
    pwned: 'Wenn du dieses Passwort irgendwo verwendest, solltest du es ändern.'
  },
  timeEstimation: {
    ltSecond: 'weniger als eine Sekunde',
    second: '{base} Sekunde',
    seconds: '{base} Sekunden',
    minute: '{base} Minute',
    minutes: '{base} Minuten',
    hour: '{base} Stunde',
    hours: '{base} Stunden',
    day: '{base} Tag',
    days: '{base} Tage',
    month: '{base} Monat',
    months: '{base} Monate',
    year: '{base} Jahr',
    years: '{base} Jahre',
    centuries: 'Jahrhunderte'
  }
};

/* =========================================================
   Laden von zxcvbn-ts und der Passwortliste
   ========================================================= */

/** Lädt ein klassisches Skript aus dem Repository (keine fremden Server). */
function ladeSkript(pfad) {
  return new Promise((erfuellen, ablehnen) => {
    const skript = document.createElement('script');
    skript.src = pfad;
    skript.async = false; // Reihenfolge beibehalten
    skript.onload = () => erfuellen();
    skript.onerror = () => ablehnen(new Error(`Skript ${pfad} konnte nicht geladen werden.`));
    document.head.append(skript);
  });
}

let zxcvbnVersprechen = null;

/**
 * Lädt zxcvbn-ts (einmalig) und richtet es ein.
 * @returns {Promise<object>} eine ZxcvbnFactory-Instanz mit check()
 */
function ladeZxcvbn() {
  if (zxcvbnVersprechen) return zxcvbnVersprechen;
  zxcvbnVersprechen = Promise.all(ZXCVBN_DATEIEN.map(ladeSkript)).then(() => {
    const pakete = window.zxcvbnts;
    const common = pakete['language-common'];
    const de = pakete['language-de'];
    const en = pakete['language-en'];
    return new pakete.core.ZxcvbnFactory({
      translations: UEBERSETZUNG,
      graphs: common.adjacencyGraphs,
      dictionary: {
        ...common.dictionary,
        ...de.dictionary,
        ...en.dictionary
      },
      // Erkennt auch Passwörter, die einem bekannten Passwort sehr ähnlich sind
      useLevenshteinDistance: true
    });
  });
  zxcvbnVersprechen.catch(() => { zxcvbnVersprechen = null; });
  return zxcvbnVersprechen;
}

let listenVersprechen = null;

/**
 * Lädt die Liste der häufigsten Passwörter.
 * @returns {Promise<Map<string, number>>} Passwort -> Platz in der Liste (1 = häufigstes)
 */
function ladePasswortliste() {
  if (listenVersprechen) return listenVersprechen;
  listenVersprechen = fetch(LISTE_PFAD, { cache: 'force-cache' })
    .then((antwort) => {
      if (!antwort.ok) throw new Error(`${LISTE_PFAD}: Status ${antwort.status}`);
      return antwort.text();
    })
    .then((text) => {
      const liste = new Map();
      let platz = 0;
      for (const zeile of text.split(/\r?\n/)) {
        // Nur Zeilenumbrüche entfernen – Leerzeichen können Teil eines Passworts sein
        if (zeile === '' || zeile.startsWith('#')) continue;
        platz++;
        if (!liste.has(zeile)) liste.set(zeile, platz);
      }
      return liste;
    });
  listenVersprechen.catch(() => { listenVersprechen = null; });
  return listenVersprechen;
}

/**
 * Sucht ein Passwort in der Liste: zuerst genau, dann ohne Gross-/Kleinschreibung.
 * @returns {{platz:number, genau:boolean}|null}
 */
export function sucheInListe(liste, passwort) {
  if (liste.has(passwort)) return { platz: liste.get(passwort), genau: true };
  const klein = passwort.toLowerCase();
  if (liste.has(klein)) return { platz: liste.get(klein), genau: false };
  return null;
}

/* =========================================================
   Leak-Prüfung (Have I Been Pwned, k-Anonymität)
   ========================================================= */

/** SHA-1-Hash eines Textes als Hex-String in Grossbuchstaben (Web Crypto API). */
export async function sha1Hex(text) {
  const daten = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-1', daten);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Fragt die Pwned Passwords API ab.
 * Gesendet werden nur die ersten 5 Zeichen des Hashes. Der Rest wird lokal verglichen.
 * Mit "Add-Padding" füllt der Server die Antwort mit Scheineinträgen auf,
 * damit auch die Grösse der Antwort nichts verrät.
 *
 * @param {string} passwort
 * @returns {Promise<number>} wie oft das Passwort in Leaks vorkam (0 = nicht gefunden)
 */
export async function pruefeLeak(passwort) {
  const hash = await sha1Hex(passwort);
  const anfang = hash.slice(0, 5);
  const rest = hash.slice(5);

  const antwort = await fetch(HIBP_URL + anfang, {
    headers: { 'Add-Padding': 'true' },
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer'
  });
  if (!antwort.ok) {
    const fehler = new Error(`HIBP-Status ${antwort.status}`);
    fehler.status = antwort.status;
    throw fehler;
  }

  const text = await antwort.text();
  for (const zeile of text.split('\n')) {
    const [suffix, anzahl] = zeile.trim().split(':');
    if (suffix === rest) return Number(anzahl) || 0;
  }
  return 0;
}

/* =========================================================
   Verbindung mit der Seite
   ========================================================= */

function initialisiere() {
  const el = {
    eingabe: document.getElementById('pr-eingabe'),
    zeigen: document.getElementById('pr-zeigen'),
    status: document.getElementById('pr-status'),
    ergebnis: document.getElementById('pr-ergebnis'),
    staerke: document.getElementById('pr-staerke'),
    punkte: document.getElementById('pr-punkte'),
    zeit: document.getElementById('pr-zeit'),
    liste: document.getElementById('pr-liste'),
    listeInfo: document.getElementById('pr-liste-info'),
    tipps: document.getElementById('pr-tipps'),
    leak: document.getElementById('pr-leak'),
    leakErgebnis: document.getElementById('pr-leak-ergebnis')
  };
  if (!el.eingabe) return;

  let zxcvbn = null;        // fertig eingerichtete zxcvbn-Instanz
  let zxcvbnFehler = false;
  let liste = null;         // Map der häufigsten Passwörter
  let listeFehler = false;
  let leakNummer = 0;       // verwirft veraltete Leak-Antworten
  let wartezeit = null;

  /* ---------- Ein-/Ausblenden ---------- */
  el.zeigen.addEventListener('click', () => {
    const sichtbar = el.eingabe.type === 'password';
    el.eingabe.type = sichtbar ? 'text' : 'password';
    el.zeigen.setAttribute('aria-pressed', String(sichtbar));
  });

  /* ---------- Laden beim ersten Öffnen des Tabs ---------- */
  let gestartet = false;
  function starteLaden() {
    if (gestartet) return;
    gestartet = true;
    el.status.textContent = 'Prüfwerkzeug wird geladen …';

    ladeZxcvbn()
      .then((instanz) => { zxcvbn = instanz; })
      .catch((fehler) => {
        zxcvbnFehler = true;
        console.warn('zxcvbn-ts nicht geladen:', fehler.message);
      })
      .finally(fertigGeladen);

    ladePasswortliste()
      .then((map) => { liste = map; })
      .catch((fehler) => {
        listeFehler = true;
        console.warn('Passwortliste nicht geladen:', fehler.message);
      })
      .finally(fertigGeladen);
  }

  function fertigGeladen() {
    const zxcvbnFertig = zxcvbn || zxcvbnFehler;
    const listeFertig = liste || listeFehler;
    if (!zxcvbnFertig || !listeFertig) return;

    const meldungen = [];
    if (zxcvbnFehler) meldungen.push('Die Stärkebewertung konnte leider nicht geladen werden. Bitte lade die Seite neu.');
    if (listeFehler) meldungen.push('Die Liste der häufigsten Passwörter konnte nicht geladen werden.');
    el.status.textContent = meldungen.join(' ');
    bewerte();
  }

  document.addEventListener('passwortinator:tab', (ereignis) => {
    if (ereignis.detail.tab === 'pruefen') starteLaden();
  });
  el.eingabe.addEventListener('focus', starteLaden);

  /* ---------- Bewertung ---------- */

  /** Zeigt eine Liste von Tipps an. */
  function zeigeTipps(tipps) {
    el.tipps.textContent = '';
    for (const tipp of tipps) {
      const punkt = document.createElement('li');
      punkt.textContent = tipp;
      el.tipps.append(punkt);
    }
  }

  /** Bewertet das aktuell eingegebene Passwort und aktualisiert die Anzeige. */
  function bewerte() {
    const passwort = el.eingabe.value;
    el.leak.disabled = passwort.length === 0;

    if (passwort.length === 0) {
      el.ergebnis.hidden = true;
      zeigeStaerke(el.staerke, null);
      return;
    }
    if (!zxcvbn && !liste) {
      // Noch nichts geladen (oder alles fehlgeschlagen)
      return;
    }

    el.ergebnis.hidden = false;
    const tipps = [];

    // 1. zxcvbn-Bewertung
    let stufe = null;
    let stufeZxcvbn = null;
    if (zxcvbn) {
      const resultat = zxcvbn.check(passwort);
      stufeZxcvbn = resultat.score;
      stufe = resultat.score;
      el.zeit.textContent = resultat.crackTimes.offlineSlowHashingXPerSecond.display;
      if (resultat.feedback.warning) tipps.push(resultat.feedback.warning);
      tipps.push(...resultat.feedback.suggestions);
    } else {
      el.zeit.textContent = 'nicht verfügbar';
    }

    // 2. Abgleich mit der Liste der häufigsten Passwörter
    const treffer = liste ? sucheInListe(liste, passwort) : null;
    if (treffer) {
      stufe = 0; // Herunterstufen: Solche Passwörter werden zuerst ausprobiert
      el.zeit.textContent = 'sofort';
      el.liste.textContent = '';
      const titel = document.createElement('p');
      titel.className = 'hinweis-titel';
      titel.textContent = `Achtung: Dieses Passwort steht auf Platz ${formatiereZahl(treffer.platz)} der häufigsten Passwörter!`;
      const text = document.createElement('p');
      text.textContent =
        (treffer.genau ? '' : 'Bis auf die Gross-/Kleinschreibung ist es identisch. ') +
        'Angreifer probieren solche Passwörter immer zuerst aus. ' +
        'Die Bewertung wurde deshalb auf «Sehr schwach» heruntergestuft' +
        (stufeZxcvbn !== null && stufeZxcvbn > 0 ? ` (ohne Liste: «${STUFEN_TEXT[stufeZxcvbn]}»).` : '.');
      el.liste.append(titel, text);
      el.liste.hidden = false;
      tipps.unshift('Wähle ein ganz anderes Passwort – am besten mit dem Passwort- oder Passphrasen-Generator.');
    } else {
      el.liste.hidden = true;
    }

    // Hinweis, falls nur eine Platzhalterliste vorhanden ist
    if (liste && liste.size < MIN_LISTENGROESSE) {
      el.listeInfo.textContent =
        `Hinweis: Es ist nur eine kleine Platzhalter-Liste mit ${formatiereZahl(liste.size)} Passwörtern geladen.`;
      el.listeInfo.hidden = false;
    } else {
      el.listeInfo.hidden = true;
    }

    // Eigener Zusatztipp zur Länge
    if (passwort.length < 12) {
      tipps.push('Mach dein Passwort länger: mindestens 12, besser 16 Zeichen.');
    }

    if (stufe === null) {
      // Ohne zxcvbn und ohne Treffer gibt es keine Bewertung
      zeigeStaerke(el.staerke, null);
      el.punkte.textContent = '–';
    } else {
      zeigeStaerke(el.staerke, stufe);
      el.punkte.textContent = String(stufe);
    }

    if (tipps.length === 0) {
      tipps.push(stufe >= 3
        ? 'Keine Verbesserungsvorschläge – gut gemacht! Verwende dieses Passwort nur für ein einziges Konto.'
        : 'Mach dein Passwort länger oder verwende mehrere zufällige Wörter.');
    }
    // Doppelte Tipps entfernen
    zeigeTipps([...new Set(tipps)]);
  }

  el.eingabe.addEventListener('input', () => {
    // Altes Leak-Ergebnis gehört zum alten Passwort – entfernen
    leakNummer++;
    el.leakErgebnis.textContent = '';
    el.leak.disabled = el.eingabe.value.length === 0;
    el.leak.textContent = 'In Datenleaks suchen';

    // Kurz warten, bis die Eingabe pausiert (flüssigeres Tippen)
    clearTimeout(wartezeit);
    wartezeit = setTimeout(bewerte, 150);
  });

  /* ---------- Leak-Prüfung auf Knopfdruck ---------- */

  function zeigeLeakErgebnis(art, titel, text) {
    el.leakErgebnis.textContent = '';
    const box = document.createElement('div');
    box.className = `hinweis hinweis-${art}`;
    const t = document.createElement('p');
    t.className = 'hinweis-titel';
    t.textContent = titel;
    const p = document.createElement('p');
    p.textContent = text;
    box.append(t, p);
    el.leakErgebnis.append(box);
  }

  el.leak.addEventListener('click', async () => {
    const passwort = el.eingabe.value;
    if (!passwort) return;

    if (!window.isSecureContext || !crypto.subtle) {
      zeigeLeakErgebnis('fehler', 'Prüfung nicht möglich',
        'Die Leak-Prüfung funktioniert nur, wenn die Seite über https (oder lokal über localhost) geöffnet wird.');
      return;
    }

    const nummer = ++leakNummer;
    el.leak.disabled = true;
    el.leak.textContent = 'Wird geprüft …';
    el.leakErgebnis.textContent = '';

    try {
      const anzahl = await pruefeLeak(passwort);
      if (nummer !== leakNummer) return; // Passwort wurde inzwischen geändert
      if (anzahl > 0) {
        zeigeLeakErgebnis('fehler',
          `Achtung: Dieses Passwort kam ${formatiereZahl(anzahl)}-mal in Datenleaks vor!`,
          'Es ist öffentlich bekannt und wird von Angreifern ausprobiert. ' +
          'Verwende es nicht mehr und ändere es überall, wo du es benutzt.');
      } else {
        zeigeLeakErgebnis('erfolg',
          'Gute Nachricht: In keinem bekannten Datenleak gefunden.',
          'Das heisst aber nicht automatisch, dass das Passwort sicher ist – achte auch auf die Bewertung oben.');
      }
    } catch (fehler) {
      if (nummer !== leakNummer) return;
      const offline = !navigator.onLine || fehler instanceof TypeError;
      zeigeLeakErgebnis('fehler', 'Die Prüfung hat leider nicht geklappt.',
        offline
          ? 'Bist du mit dem Internet verbunden? Der Dienst «Have I Been Pwned» konnte nicht erreicht werden. Versuch es später nochmals.'
          : 'Der Dienst «Have I Been Pwned» hat nicht wie erwartet geantwortet. Versuch es in ein paar Minuten nochmals.');
      console.warn('Leak-Prüfung fehlgeschlagen:', fehler.message); // enthält kein Passwort
    } finally {
      if (nummer === leakNummer) {
        el.leak.disabled = el.eingabe.value.length === 0;
        el.leak.textContent = 'In Datenleaks suchen';
      }
    }
  });
}

initialisiere();
