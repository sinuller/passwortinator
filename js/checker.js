/**
 * checker.js – Passwort-Prüfer
 *
 * 1. Stärkebewertung mit zxcvbn-ts (lokal in js/vendor/zxcvbn-ts/),
 *    mit deutschen und englischen Wörterbüchern und eigener deutscher Übersetzung.
 * 2. Abgleich mit der lokalen Liste häufiger Passwörter (data/common-passwords.txt,
 *    weltweit, viele Sprachen und eine Datenleak-Liste). Treffer stufen die Bewertung herunter.
 * 3. Leak-Prüfung über die Pwned Passwords API von "Have I Been Pwned"
 *    mit k-Anonymität – automatisch, sobald man kurz nicht mehr tippt.
 *    Ein Treffer stuft die Bewertung ebenfalls herunter.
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

/**
 * «Sehr stark» (und damit der Erfolg) gibt es im Prüfer erst, wenn zxcvbn
 * mindestens 10^16 Versuche schätzt – so viel wie für ein zufälliges Passwort
 * mit 16 Zeichen. zxcvbn selbst vergibt die Höchstnote schon ab 10^10 Versuchen,
 * also z. B. für 12 zufällige Zeichen oder «Tr0ub4dor&3». Das ist uns zu wenig.
 */
const MIN_LOG10_SEHR_STARK = 16;

const HIBP_URL = 'https://api.pwnedpasswords.com/range/';

/** So lange (in ms) muss die Eingabe ruhen, bevor automatisch in Datenleaks gesucht wird. */
const LEAK_WARTEZEIT = 700;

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
 * Wichtigkeit einer Liste für die Anzeige (kleiner = wichtiger).
 * Für Nutzerinnen und Nutzer aus der Schweiz ist «Platz 9 der Liste Deutsch»
 * aussagekräftiger als z. B. ein Treffer in der isländischen Liste.
 */
function listenRang(name) {
  if (name === 'Deutsch') return 0;
  if (name.startsWith('weltweit')) return 1;
  if (name.startsWith('Datenleak')) return 2;
  return 3;
}

/**
 * Lädt die Liste häufiger Passwörter.
 *
 * Die Datei besteht aus Abschnitten. Eine Zeile "# Liste: <Name>" beginnt einen
 * neuen Abschnitt (z. B. "Deutsch"). Innerhalb eines Abschnitts sind die
 * Passwörter nach Häufigkeit sortiert. Andere Zeilen mit "#" sind Kommentare.
 *
 * @returns {Promise<{eintraege: Map<string, {platz:number, liste:string}>, anzahl:number}>}
 */
function ladePasswortliste() {
  if (listenVersprechen) return listenVersprechen;
  listenVersprechen = fetch(LISTE_PFAD)
    .then((antwort) => {
      if (!antwort.ok) throw new Error(`${LISTE_PFAD}: Status ${antwort.status}`);
      return antwort.text();
    })
    .then((text) => {
      const eintraege = new Map();
      let liste = 'häufige Passwörter';
      let platz = 0;
      let anzahl = 0;
      for (const zeile of text.split(/\r?\n/)) {
        if (zeile.startsWith('# Liste:')) {
          liste = zeile.slice('# Liste:'.length).trim();
          platz = 0;
          continue;
        }
        // Nur Zeilenumbrüche entfernen – Leerzeichen können Teil eines Passworts sein
        if (zeile === '' || zeile.startsWith('#')) continue;
        platz++;
        anzahl++;
        // Steht ein Passwort in mehreren Listen, gewinnt die wichtigere Liste
        // (Deutsch vor weltweit vor Datenleak-Liste vor anderen Sprachen),
        // bei gleicher Wichtigkeit der bessere (kleinere) Platz.
        const bisher = eintraege.get(zeile);
        const neu = { platz, liste, rang: listenRang(liste) };
        if (!bisher || neu.rang < bisher.rang || (neu.rang === bisher.rang && platz < bisher.platz)) {
          eintraege.set(zeile, neu);
        }
      }
      return { eintraege, anzahl };
    });
  listenVersprechen.catch(() => { listenVersprechen = null; });
  return listenVersprechen;
}

/**
 * Sucht ein Passwort in der Liste: zuerst genau, dann ohne Gross-/Kleinschreibung.
 * @returns {{platz:number, liste:string, genau:boolean}|null}
 */
export function sucheInListe(eintraege, passwort) {
  if (eintraege.has(passwort)) return { ...eintraege.get(passwort), genau: true };
  const klein = passwort.toLowerCase();
  if (eintraege.has(klein)) return { ...eintraege.get(klein), genau: false };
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
 * Zwischenspeicher (nur im Arbeitsspeicher, bis die Seite geschlossen wird):
 * Hash-Anfang (5 Zeichen) -> Antwort des Servers. Er enthält nur die öffentliche
 * Antwort von HIBP, kein Passwort. So wird beim Hin-und-her-Tippen nicht jedes Mal
 * neu angefragt.
 */
const hibpAntworten = new Map();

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

  let text = hibpAntworten.get(anfang);
  if (text === undefined) {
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
    text = await antwort.text();
    hibpAntworten.set(anfang, text);
  }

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
    leakKurz: document.getElementById('pr-leak-kurz'),
    liste: document.getElementById('pr-liste'),
    listeInfo: document.getElementById('pr-liste-info'),
    leakErgebnis: document.getElementById('pr-leak-ergebnis'),
    tipps: document.getElementById('pr-tipps'),
    erklaerung: document.getElementById('leak-erklaerung')
  };
  if (!el.eingabe) return;

  let zxcvbn = null;        // fertig eingerichtete zxcvbn-Instanz
  let zxcvbnFehler = false;
  let liste = null;         // { eintraege, anzahl } der häufigen Passwörter
  let listeFehler = false;
  let wartezeit = null;     // Timer für die Stärkebewertung
  let leakTimer = null;     // Timer für die automatische Leak-Suche
  let leakNummer = 0;       // verwirft veraltete Leak-Antworten

  /**
   * Zustand der Leak-Suche für das aktuell eingegebene Passwort.
   * Es wird bewusst nur das Ergebnis gemerkt, nicht das Passwort selbst.
   *   art: 'leer' | 'wartet' | 'laeuft' | 'fertig' | 'fehler'
   */
  let leak = { art: 'leer', anzahl: 0, meldung: '' };

  /* ---------- Ein-/Ausblenden ---------- */
  el.zeigen.addEventListener('click', () => {
    const sichtbar = el.eingabe.type === 'password';
    el.eingabe.type = sichtbar ? 'text' : 'password';
    el.zeigen.setAttribute('aria-pressed', String(sichtbar));
  });

  /* ---------- Link "so funktioniert das" öffnet die Erklärung ---------- */
  document.querySelector('a[href="#leak-erklaerung"]')?.addEventListener('click', (ereignis) => {
    ereignis.preventDefault(); // Adresse (#pruefen) nicht verändern
    el.erklaerung.open = true;
    el.erklaerung.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.erklaerung.querySelector('summary').focus({ preventScroll: true });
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
      .then((daten) => { liste = daten; })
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

  /* ---------- Anzeige-Helfer ---------- */

  /** Zeigt eine Liste von Tipps an. */
  function zeigeTipps(tipps) {
    el.tipps.textContent = '';
    for (const tipp of tipps) {
      const punkt = document.createElement('li');
      punkt.textContent = tipp;
      el.tipps.append(punkt);
    }
  }

  /** Füllt eine Hinweisbox mit Titel und Text. */
  function fuelleHinweis(box, art, titel, text) {
    box.className = `hinweis hinweis-${art}`;
    box.textContent = '';
    const t = document.createElement('p');
    t.className = 'hinweis-titel';
    t.textContent = titel;
    const p = document.createElement('p');
    p.textContent = text;
    box.append(t, p);
  }

  /**
   * Zeigt die gemeinsame rote Warnung für bekannte Passwörter
   * (Treffer in Datenleaks und/oder in der Liste häufiger Passwörter).
   * @param {string[]} gruende ein oder zwei Sätze
   */
  function zeigeWarnung(gruende) {
    el.liste.className = 'hinweis hinweis-fehler';
    el.liste.textContent = '';
    const titel = document.createElement('p');
    titel.className = 'hinweis-titel';
    titel.textContent = 'Achtung: Dieses Passwort ist bekannt und unsicher!';
    const liste = document.createElement('ul');
    liste.className = 'tippliste';
    for (const grund of gruende) {
      const punkt = document.createElement('li');
      punkt.textContent = grund;
      liste.append(punkt);
    }
    const text = document.createElement('p');
    text.textContent = 'Angreifer probieren solche Passwörter immer zuerst aus. ' +
      'Verwende es nicht und ändere es überall, wo du es benutzt.';
    el.liste.append(titel, liste, text);
    el.liste.hidden = false;
  }

  /** Zeigt das Ergebnis der Leak-Suche an (Kurzzeile, bei Fehlern eine Box). */
  function zeigeLeak() {
    el.leakErgebnis.textContent = '';
    switch (leak.art) {
      case 'wartet':
      case 'laeuft':
        el.leakKurz.textContent = 'wird gesucht …';
        break;
      case 'fertig':
        // Ein Treffer erscheint in der gemeinsamen Warnung (siehe bewerte()), hier nur die Kurzzeile
        el.leakKurz.textContent = leak.anzahl > 0
          ? `${formatiereZahl(leak.anzahl)}-mal gefunden`
          : 'nicht gefunden ✓';
        break;
      case 'fehler': {
        el.leakKurz.textContent = 'Suche nicht möglich';
        const box = document.createElement('div');
        fuelleHinweis(box, 'warnung', 'Die Suche in Datenleaks hat leider nicht geklappt.', leak.meldung);
        const knopf = document.createElement('button');
        knopf.type = 'button';
        knopf.className = 'knopf knopf-zweit';
        knopf.textContent = 'Nochmals versuchen';
        knopf.addEventListener('click', () => starteLeakSuche());
        box.append(knopf);
        el.leakErgebnis.append(box);
        break;
      }
      default:
        el.leakKurz.textContent = '–';
    }
  }

  /* ---------- Bewertung (zxcvbn + Liste + Leak-Ergebnis) ---------- */

  /** Bewertet das aktuell eingegebene Passwort und aktualisiert die Anzeige. */
  function bewerte() {
    const passwort = el.eingabe.value;

    if (passwort.length === 0) {
      el.ergebnis.hidden = true;
      zeigeStaerke(el.staerke, null);
      return;
    }
    if (!zxcvbn && !liste) {
      // Noch nichts geladen (oder alles fehlgeschlagen) – die Leak-Suche läuft trotzdem
      el.ergebnis.hidden = false;
      zeigeLeak();
      return;
    }

    el.ergebnis.hidden = false;
    const tipps = [];

    // 1. zxcvbn-Bewertung
    let stufe = null;
    let stufeZxcvbn = null;
    let knappVorbei = false; // zxcvbn hätte «Sehr stark» gegeben, uns reicht es noch nicht
    if (zxcvbn) {
      const resultat = zxcvbn.check(passwort);
      stufe = resultat.score;
      // Höchstnote nur, wenn das Passwort wirklich sehr stark ist (siehe oben)
      if (stufe === 4 && resultat.guessesLog10 < MIN_LOG10_SEHR_STARK) {
        stufe = 3;
        knappVorbei = true;
      }
      stufeZxcvbn = stufe;
      el.zeit.textContent = resultat.crackTimes.offlineSlowHashingXPerSecond.display;
      if (resultat.feedback.warning) tipps.push(resultat.feedback.warning);
      tipps.push(...resultat.feedback.suggestions);
    } else {
      el.zeit.textContent = 'nicht verfügbar';
    }

    // 2. + 3. Liste häufiger Passwörter und Datenleaks: EINE gemeinsame Warnung
    const gruende = [];
    if (leak.art === 'fertig' && leak.anzahl > 0) {
      gruende.push(`Es kam ${formatiereZahl(leak.anzahl)}-mal in Datenleaks vor.`);
    }
    const treffer = liste ? sucheInListe(liste.eintraege, passwort) : null;
    if (treffer) {
      gruende.push(
        `Es gehört zu den häufigsten Passwörtern (Platz ${formatiereZahl(treffer.platz)} der Liste «${treffer.liste}»` +
        (treffer.genau ? ').' : ', bis auf Gross-/Kleinschreibung).'));
    }

    if (gruende.length > 0) {
      stufe = 0; // Herunterstufen: Solche Passwörter werden zuerst ausprobiert
      el.zeit.textContent = 'sofort';
      zeigeWarnung(gruende);
      tipps.unshift('Wähle ein ganz anderes Passwort – am besten mit dem Passwort- oder Passphrasen-Generator.');
    } else {
      el.liste.hidden = true;
    }

    // Hinweis, wenn die Bewertung heruntergestuft wurde
    if (stufe === 0 && stufeZxcvbn !== null && stufeZxcvbn > 0) {
      tipps.push(`Ohne Listen- und Leak-Treffer hätte die Bewertung «${STUFEN_TEXT[stufeZxcvbn]}» gelautet.`);
    }

    // Hinweis, falls nur eine Platzhalterliste vorhanden ist
    if (liste && liste.anzahl < MIN_LISTENGROESSE) {
      el.listeInfo.textContent =
        `Hinweis: Es ist nur eine kleine Platzhalter-Liste mit ${formatiereZahl(liste.anzahl)} Passwörtern geladen.`;
      el.listeInfo.hidden = false;
    } else {
      el.listeInfo.hidden = true;
    }

    // Ansporn, wenn nur wenig zu «Sehr stark» fehlt
    if (knappVorbei && stufe === 3) {
      tipps.push('Fast geschafft: Für «Sehr stark» fehlt nur noch etwas Länge – zum Beispiel ein zusätzliches Wort oder ein paar Zeichen mehr.');
    }

    // Eigener Zusatztipp zur Länge
    if (passwort.length < 12) {
      tipps.push('Mach dein Passwort länger: mindestens 12, besser 16 Zeichen.');
    }

    if (stufe === null) {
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
    zeigeTipps([...new Set(tipps)]); // doppelte Tipps entfernen
    zeigeLeak();
  }

  /* ---------- Automatische Leak-Suche ---------- */

  /** Sucht das aktuell eingegebene Passwort in Datenleaks (HIBP, k-Anonymität). */
  async function starteLeakSuche() {
    const passwort = el.eingabe.value;
    if (!passwort) return;
    const nummer = ++leakNummer;

    if (!window.isSecureContext || !crypto.subtle) {
      leak = { art: 'fehler', anzahl: 0,
        meldung: 'Die Suche funktioniert nur, wenn die Seite über https (oder lokal über localhost) geöffnet wird.' };
      bewerte();
      return;
    }
    if (!navigator.onLine) {
      leak = { art: 'fehler', anzahl: 0,
        meldung: 'Du bist offline. Die Bewertung und die Liste häufiger Passwörter funktionieren trotzdem. ' +
          'Für die Suche in Datenleaks brauchst du eine Internetverbindung.' };
      bewerte();
      return;
    }

    leak = { art: 'laeuft', anzahl: 0, meldung: '' };
    zeigeLeak();

    try {
      const anzahl = await pruefeLeak(passwort);
      if (nummer !== leakNummer) return; // Passwort wurde inzwischen geändert
      leak = { art: 'fertig', anzahl, meldung: '' };
    } catch (fehler) {
      if (nummer !== leakNummer) return;
      const offline = !navigator.onLine || fehler instanceof TypeError;
      leak = { art: 'fehler', anzahl: 0,
        meldung: offline
          ? 'Bist du mit dem Internet verbunden? Der Dienst «Have I Been Pwned» konnte nicht erreicht werden.'
          : 'Der Dienst «Have I Been Pwned» hat nicht wie erwartet geantwortet. Versuch es in ein paar Minuten nochmals.' };
      console.warn('Leak-Prüfung fehlgeschlagen:', fehler.message); // enthält kein Passwort
    }
    bewerte();
  }

  el.eingabe.addEventListener('input', () => {
    // Neues Passwort: altes Leak-Ergebnis verwerfen
    leakNummer++;
    clearTimeout(leakTimer);
    leak = el.eingabe.value ? { art: 'wartet', anzahl: 0, meldung: '' } : { art: 'leer', anzahl: 0, meldung: '' };

    // Stärke schnell aktualisieren (kurze Pause), Leak-Suche erst bei längerer Pause
    clearTimeout(wartezeit);
    wartezeit = setTimeout(bewerte, 150);
    if (el.eingabe.value) {
      leakTimer = setTimeout(starteLeakSuche, LEAK_WARTEZEIT);
    }
  });
}

initialisiere();
