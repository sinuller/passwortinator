# Aufbau des Codes

Der Passwortinator ist eine statische Webseite ohne Build-Schritt. Der Browser
lädt die Dateien so, wie sie im Repository liegen.

## Dateien

```
/
├── index.html            Einzige HTML-Seite mit allen vier Tabs
├── favicon.svg           Symbol im Browser-Tab (Pixel-Herz)
├── img/pokal.svg         Pixel-Pokal für „Erfolg freigeschaltet“
├── css/style.css         Gesamtes Layout im Retro-Game-Stil, Hell-/Dunkelmodus
├── js/
│   ├── main.js           Gemeinsame Funktionen, Tabs, Theme
│   ├── generator.js      Passwort-Generator
│   ├── passphrase.js     Passphrasen-Generator
│   ├── pin.js            PIN-Generator
│   ├── checker.js        Passwort-Prüfer (zxcvbn-ts, Liste, Leak-Prüfung)
│   └── vendor/zxcvbn-ts/ Lokale Kopie von zxcvbn-ts mit Lizenzen
├── data/
│   ├── wordlist-de.txt   Deutsche Wortliste (ein Wort pro Zeile)
│   ├── wordlist-en.txt   Englische Wortliste (EFF)
│   └── common-passwords.txt  ~140'000 häufige Passwörter (mehrere Listen)
└── docs/                 Diese Dokumentation
```

## Module und Abhängigkeiten

Alle eigenen Skripte sind **ES-Module** (`<script type="module">`). Module werden
automatisch erst ausgeführt, wenn das HTML fertig eingelesen ist.

```
generator.js ─┐
passphrase.js ┼──► importieren Hilfsfunktionen aus main.js
pin.js ───────┤
checker.js ───┘
```

`main.js` stellt bereit:

| Funktion | Zweck |
|---|---|
| `zufallsIndex(max)` | Sichere Zufallszahl 0 … max-1 (Rejection Sampling, siehe [generatoren.md](generatoren.md)) |
| `zufallsElement(liste)`, `mischen(liste)` | Zufälliges Element bzw. Fisher-Yates-Mischen |
| `kopiereText(text, knopf)` | Kopieren in die Zwischenablage mit „Kopiert ✓“ am Knopf |
| `zeigeErgebnisText(element, text, {effekt})` | Zeigt ein Ergebnis an; mit `effekt: true` werden die Zeichen kurz „gewürfelt“ (höchstens ca. 0.8 s, entfällt bei „Bewegung reduzieren“). Kopiert wird immer der echte Wert, nie der Text während des Effekts. |
| `zeigeStaerke(element, stufe, zusatz)` | Stärkeanzeige als Herzen (Stufe 0–4 = 1–5 Herzen) mit Text |
| `stufeAusBits(bits)` | Ordnet einer Entropie eine Stufe zu (siehe [entropie.md](entropie.md)) |
| `formatiereZahl(zahl)` | Schweizer Zahlenformat (1’000’000) |
| `ansagen(text)` | Meldung für Screenreader über eine `aria-live`-Region |

Ausserdem richtet `main.js` beim Ereignis `DOMContentLoaded` die Tabs und den
Hell-/Dunkelmodus ein.

## Tabs

- Aufbau nach dem [ARIA-Tab-Muster](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/):
  `role="tablist"`, `role="tab"` und `role="tabpanel"`.
- Bedienung: Klick, Pfeiltasten links/rechts (bzw. oben/unten), Pos1 und Ende.
- Der aktive Tab steht im Anker der Adresse (`#passwort`, `#passphrase`, `#pin`,
  `#pruefen`). So kann man direkt auf einen Tab verlinken.
- Bei jedem Wechsel löst `main.js` das Ereignis `passwortinator:tab` aus.
  `passphrase.js` und `checker.js` nutzen es, um ihre Daten erst beim ersten Öffnen
  des Tabs zu laden (die Seite startet dadurch schneller).

## Design: Retro-Game

Der „Passwortinator 3000“ sieht aus wie ein altes Videospiel. Die Spiel-Ideen
sollen helfen, sich gute Passwörter zu merken – ohne die Bedienung schwieriger
zu machen.

- **Titel** in Grossbuchstaben mit hartem, versetztem Schatten, darunter
  „Press Start“ (blinkt beim Laden nur kurz und bleibt dann stehen).
- **Tabs als Spielmenü:** Vier grosse Menü-Knöpfe (Passwort, Passphrase, PIN,
  Prüfen) mit Pixel-Symbol und kurzem Hinweis. Der aktive Knopf ist hervorgehoben und
  mit ▶ markiert (nicht nur mit Farbe).
- **Würfeln:** Beim Generieren werden die Zeichen kurz „gewürfelt“ und bleiben
  dann von links nach rechts stehen – wie bei einem Spielautomaten. Die
  Zwischenzeichen kommen ebenfalls aus `crypto.getRandomValues()`.
- **Pixel-Rahmen:** Kästen, Felder und Knöpfe haben eckige Rahmen mit
  „abgeschnittenen“ Ecken. Sie entstehen aus vier Schatten ohne Unschärfe
  (`box-shadow`); im Windows-Kontrastdesign werden stattdessen echte Rahmen gezeigt.
- **Knöpfe als Spiel-Tasten:** rot für die Hauptaktion (mit ▶), blau für die
  zweite Aktion; sie „sinken“ beim Drücken ein.
- **Stärke = Leben:** 1 bis 5 Pixel-Herzen (Stufe 0–4). Die Herzen sind reine
  Dekoration (`aria-hidden`), der Text „Stärke: …“ sagt dasselbe in Worten.
- **Erfolg:** Bei „Sehr stark“ erscheint „Erfolg freigeschaltet“ mit einem
  Pixel-Pokal. Das gibt es bewusst nur bei wirklich starken Passwörtern: im
  Generator ab 100 Bit (z. B. 16 Zeichen), im Prüfer ab 10^16 geschätzten
  Versuchen (siehe [`entropie.md`](entropie.md) und
  [`leak-pruefung.md`](leak-pruefung.md)).
- **Pixel-Symbole statt Emojis:** Schlüssel, Sprechblase, Ziffernblock, Lupe,
  Schloss, Mond/Sonne und Pokal sind eigene Grafiken aus 12 × 12 Pixeln
  (SVG direkt im HTML, Farbe über `currentColor`). Sie sind für Screenreader
  ausgeblendet, weil daneben immer ein Text steht. Emojis sehen auf jedem
  Gerät anders aus und passen nicht zum Retro-Stil.
- **Game Over:** Ein bekanntes, unsicheres Passwort im Prüfer bekommt einen
  roten Kasten mit der Beschriftung „Game Over“. Weitere Kästen: Info, OK, Achtung.
- **Lesbarkeit:** Die Monospace-Schrift des Systems (keine externen Schriften).
  Nur Titel, Beschriftungen und Knöpfe stehen in Grossbuchstaben, längere Texte
  normal. Zeichen wie ▶ kommen aus dem CSS (`content: "▶" / ""`) und werden von
  Screenreadern nicht vorgelesen.
- **Handy und Tablet:** Die Tabs stehen als 2 × 2 Raster, die Knöpfe werden breiter.

## Hell-/Dunkelmodus

- Standard ist die Einstellung des Betriebssystems (`prefers-color-scheme`).
- Der Knopf „Dunkelmodus“ setzt `data-theme="dark"` bzw. `"light"` auf `<html>`.
  Die Wahl wird als einzige Einstellung im `localStorage` gespeichert.
- Dunkel ist das „Nacht-Level“ (Dunkelblau mit gelbem Titel), hell das „Tag-Level“ (Himmelblau mit rotem Titel).
- Alle Farben sind CSS-Variablen in `css/style.css`. Die Kontraste erfüllen
  mindestens WCAG AA.

## Sicherheit im HTML

- **Content-Security-Policy** (Meta-Tag in `index.html`): Skripte, Styles, Bilder
  und Daten nur vom eigenen Server; Verbindungen zusätzlich nur zu
  `https://api.pwnedpasswords.com`. Inline-Skripte sind dadurch blockiert.
- `<meta name="referrer" content="no-referrer">`: Bei der Leak-Prüfung wird nicht
  mitgeteilt, von welcher Seite die Anfrage kommt.

## Barrierefreiheit

- Alle Bedienelemente haben sichtbare Beschriftungen (`<label>`), Zusatzinfos per
  `aria-describedby`.
- Gut sichtbarer Fokusrahmen (`:focus-visible`), Sprunglink „Zum Inhalt springen“.
- Umschalter (Dunkelmodus, Passwort anzeigen) verwenden `aria-pressed`.
- Meldungen wie „Kopiert“ werden über eine `aria-live`-Region angesagt.
- Animationen werden bei `prefers-reduced-motion` abgeschaltet.

## Regeln

Die verbindlichen Regeln (Zufall, Datenschutz, Schreibweise, Pfade, keine
Build-Tools, keine Drittanbieter-Ressourcen) stehen in [`../CLAUDE.md`](../CLAUDE.md).
