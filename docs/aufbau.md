# Aufbau des Codes

Der Passwortinator ist eine statische Webseite ohne Build-Schritt. Der Browser
lädt die Dateien so, wie sie im Repository liegen.

## Dateien

```
/
├── index.html            Einzige HTML-Seite mit allen fünf Tabs
├── favicon.svg           Symbol im Browser-Tab (Terminal-Zeichen >_)
├── css/style.css         Gesamtes Layout im Terminal-Design, Hell-/Dunkelmodus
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
| `zeigeErgebnisText(element, text, {effekt})` | Zeigt ein Ergebnis an; mit `effekt: true` „rattern“ die Zeichen kurz durch (höchstens ca. 0.8 s, entfällt bei „Bewegung reduzieren“). Kopiert wird immer der echte Wert, nie der Text während des Effekts. |
| `zeigeStaerke(element, stufe, zusatz)` | Stärkebalken (Stufe 0–4) mit Text |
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
  `#pruefen`, `#tipps`). So kann man direkt auf einen Tab verlinken.
- Bei jedem Wechsel löst `main.js` das Ereignis `passwortinator:tab` aus.
  `passphrase.js` und `checker.js` nutzen es, um ihre Daten erst beim ersten Öffnen
  des Tabs zu laden (die Seite startet dadurch schneller).

## Design: Terminal

Die Seite sieht aus wie ein Terminal-Fenster (Kommandozeile), mit ein paar
Anleihen bei alten Videospielen.

- **Fenster:** Titelleiste mit drei Fenster-Knöpfen (nur Dekoration), darin rechts
  der Hell-/Dunkel-Umschalter. Darunter eine Befehlszeile, der Titel mit
  Pixel-Schatten und ein Untertitel, der beim Laden „eingetippt“ wird.
- **Tabs** wie die Leiste eines Terminal-Programms (`[1] Passwort` …), der aktive
  Tab ist ausgefüllt.
- **Überschriften und Texte** mit Zeichen davor: `$` für Überschriften, `#` für
  Einleitungen (wie ein Kommentar), `>` vor Ergebnissen, `##` für Zwischentitel.
  Diese Zeichen kommen aus dem CSS (`content: "$ " / ""`) und werden von
  Screenreadern nicht vorgelesen.
- **Ergebnis** mit blinkendem Block-Cursor, der nicht mitkopiert wird.
- **Knöpfe** eckig mit hartem Pixel-Schatten, sie „drücken sich ein“; Hauptknöpfe
  haben ein Start-Dreieck ▶ wie in einem Spiel.
- **Stärkeanzeige** als Leiste mit 10 Segmenten (wie eine Lebensleiste), bei der
  höchsten Stufe steht „★ MAX“.
- **Hinweise** als Kästen mit Beschriftung im Rahmen: INFO, OK, WARNUNG, ALARM.
- **Einstellungen** in einem Kasten mit Doppellinie, Kontrollkästchen eckig
  (`[■]`), Schieberegler mit gestrichelter Spur.
- **Lesbarkeit:** Durchgehend die Monospace-Schrift des Systems (keine externen
  Schriften). Leuchten und feine Bildschirm-Zeilen gibt es nur im Dunkelmodus und
  nur sehr schwach; bei „Mehr Kontrast“ und im Windows-Kontrastdesign fallen sie
  weg.
- **Handy:** Unter 36rem Breite füllt das Fenster den ganzen Bildschirm, die Tabs
  stehen zu dritt in einer Zeile, Knöpfe werden breiter.

## Hell-/Dunkelmodus

- Standard ist die Einstellung des Betriebssystems (`prefers-color-scheme`).
- Der Knopf „Dunkelmodus“ setzt `data-theme="dark"` bzw. `"light"` auf `<html>`.
  Die Wahl wird als einzige Einstellung im `localStorage` gespeichert.
- Dunkel ist das klassische grüne Terminal, hell ein „Papier-Terminal“ mit dunkelgrüner Schrift.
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
