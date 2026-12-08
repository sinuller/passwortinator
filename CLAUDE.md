# CLAUDE.md – Regeln für den Passwortinator

Diese Datei beschreibt die **nicht verhandelbaren Regeln** für dieses Projekt.
Sie gelten für alle, die am Code arbeiten – Menschen wie KI-Assistenten.

## Projekt in einem Satz

Der Passwortinator ist eine statische Webseite (GitHub Pages), die im Browser
sichere Passwörter, Passphrasen und PINs erzeugt und Passwörter prüft.
Er ist **kein Passwort-Manager** und speichert nichts.

## 1. Zufall

- Zufallswerte werden **ausschliesslich** mit `crypto.getRandomValues()` erzeugt.
- `Math.random()` ist im ganzen Projekt **verboten** (auch nicht für „harmlose“ Dinge).
- Modulo-Bias wird mit **Rejection Sampling** vermieden. Dafür gibt es die
  zentrale Funktion `zufallsIndex(max)` in `js/main.js`. Neue Funktionen
  verwenden diese Funktion und bauen keine eigene Zufallslogik.
- Mischen von Listen nur mit Fisher-Yates und `zufallsIndex()`.

## 2. Datenschutz

- Eingegebene oder erzeugte Passwörter werden **nie** gespeichert
  (kein `localStorage`, kein `sessionStorage`, keine Cookies, keine IndexedDB),
  **nie** geloggt (kein `console.log` mit Passwörtern) und **nie** im Klartext
  an einen Server gesendet.
- Einzige erlaubte Netzwerkverbindung nach aussen: die HIBP-API
  `https://api.pwnedpasswords.com/range/` – nur mit den ersten 5 Zeichen des
  SHA-1-Hashes (k-Anonymität) und mit `Add-Padding`. Die Abfrage läuft im Tab
  „Prüfen“ automatisch, sobald die Eingabe kurz ruht (Entscheid des Teams),
  nie bei jedem einzelnen Tastendruck.
- Kein Tracking, keine Analytics, keine Cookies.
- Erlaubt in `localStorage`: nur die Einstellung für Hell-/Dunkelmodus
  (enthält keine persönlichen Daten).

## 3. Sprache und Schreibweise

- Oberfläche, Kommentare und Dokumentation auf **Deutsch**.
- **Schweizer Schreibweise**: immer „ss“, nie „ß“ (z. B. „Grösse“, „schliessen“).
- Einfache, verständliche Sprache – die Zielgruppe hat keine technischen
  Vorkenntnisse (Privatpersonen, Schülerinnen und Schüler, Lernende).
- Code durchgehend sinnvoll auf Deutsch kommentieren.

## 4. Pfade

- **Alle Pfade relativ** (`css/style.css`, `data/wordlist-de.txt`), niemals mit
  führendem `/`. Die Seite läuft im Unterordner
  `https://<benutzername>.github.io/passwortinator/`.

## 5. Keine Build-Tools

- Nur HTML, CSS und Vanilla JavaScript. Kein npm-Build, kein Bundler,
  kein Transpiler, kein Framework, kein Backend.
- Die Seite muss funktionieren, wenn man die Dateien mit einem einfachen
  statischen Server ausliefert (z. B. `python -m http.server`).
- npm darf nur verwendet werden, um Bibliotheken einmalig in einen temporären
  Ordner (`tmp/`, in `.gitignore`) zu laden; die fertigen Browser-Dateien
  werden nach `js/vendor/` kopiert und dort samt Lizenz committet.

## 6. Keine Drittanbieter-Ressourcen

- Keine CDNs, keine externen Schriften, keine externen Bilder oder Skripte.
- Alle Bibliotheken liegen lokal im Repository (`js/vendor/`) mit Lizenzhinweis.
- Einzige Ausnahme: die HIBP-API (siehe Datenschutz).

## 7. Qualität

- Responsive (Handy, Tablet, Desktop), Hell- und Dunkelmodus.
- Barrierefrei: vollständige Tastaturbedienung, ARIA-Labels, sichtbarer Fokus,
  ausreichende Kontraste (mindestens WCAG AA).
- Fehler (z. B. fehlende Datei, keine Internetverbindung) werden freundlich
  auf der Seite angezeigt, nicht nur in der Konsole.
- Vor jedem Commit lokal testen: keine Fehler in der Browser-Konsole.

## Schnellprüfung vor dem Commit

```sh
# Darf nichts finden (ausser in dieser Datei und der Dokumentation):
grep -rn "Math.random" --include=*.js .
# Darf nur api.pwnedpasswords.com finden:
grep -rnE "https?://" --include=*.js --include=*.html --include=*.css . | grep -v vendor
```
