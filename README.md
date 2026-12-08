# Passwortinator

**Passwort Generator** – sichere Passwörter, Passphrasen und PINs direkt im Browser
erstellen und Passwörter prüfen.

Der Passwortinator ist eine einfache, statische Webseite für Privatpersonen,
Schülerinnen und Schüler sowie Lernende. Man braucht keine Vorkenntnisse.
Alles läuft im eigenen Browser: Es wird **nichts gespeichert und nichts
mitgeschnitten**. Der Passwortinator ist **kein Passwort-Manager**.

🔗 **Live-Seite:** <https://sinuller.github.io/passwortinator/>

🎨 **Design-Vorschläge (Entwurf):** <https://sinuller.github.io/passwortinator/entwuerfe/design-vorschlaege.html>

<!-- Screenshot: Bild als docs/screenshot.png ablegen und die folgende Zeile aktivieren -->
<!-- ![Screenshot des Passwortinators](docs/screenshot.png) -->
_Screenshot folgt._

---

## Funktionen

| Tab | Was man dort machen kann |
|---|---|
| **Passwort** | Zufälliges Passwort mit 8–128 Zeichen (Standard 16). Gross-/Kleinbuchstaben, Zahlen und Sonderzeichen wählbar, ähnliche Zeichen (I, l, 1, \|, O, o, 0) ausschliessbar. Jede gewählte Zeichengruppe kommt garantiert vor. Stärkeanzeige mit Entropie, Kopieren-Knopf. |
| **Passphrase** | Mehrere zufällige Wörter nach dem Diceware-Prinzip, deutsche oder englische Wortliste. 3–10 Wörter (Standard 5), Trennzeichen, Grossschreibung und angehängte Zahl einstellbar. Anzeige der Entropie in Bit. |
| **PIN** | PINs mit 4–12 Ziffern (Standard 6), bis zu 10 auf einmal. Unsichere PINs (z. B. 1234, 0000, 1212, Jahreszahlen, Geburtsdaten, häufige PINs) werden automatisch verworfen. Anzeige der möglichen Kombinationen. |
| **Prüfen** | Stärkebewertung mit zxcvbn-ts (Punktzahl 0–4, geschätzte Knackzeit, Tipps auf Deutsch). Abgleich mit rund 140'000 häufigen Passwörtern (weltweit, Deutsch, Französisch, Chinesisch und 27 weitere Sprachen sowie eine Datenleak-Liste). Sobald man kurz nicht mehr tippt, wird automatisch geprüft, ob das Passwort in bekannten Datenleaks vorkommt (Have I Been Pwned, mit k-Anonymität). Treffer stufen die Bewertung auf «Sehr schwach» herunter. |
| **Tipps** | Einfache Tipps zu langen Passwörtern, Wiederverwendung, Passwort-Managern, Zwei-Faktor-Authentifizierung und sicheren PINs. |

Ausserdem: Hell- und Dunkelmodus, auf Handy, Tablet und Desktop nutzbar,
vollständig mit der Tastatur bedienbar.

## Lokal ausführen

Die Seite braucht keinen Build-Schritt, aber einen einfachen Webserver
(beim Öffnen per Doppelklick auf `index.html` können die Wortlisten nicht geladen werden).

```sh
git clone https://github.com/sinuller/passwortinator.git
cd passwortinator
python3 -m http.server 8000
```

Danach im Browser <http://localhost:8000> öffnen.
(Unter Windows heisst der Befehl meist `python` statt `python3`.)

## Veröffentlichen mit GitHub Pages

Im Repository unter **Settings → Pages** als Quelle den Branch `main` und den
Ordner `/ (root)` wählen. Weil alle Pfade relativ sind, funktioniert die Seite
direkt im Unterordner `https://<benutzername>.github.io/passwortinator/`.

## Verwendete Technologien und Bibliotheken

- **HTML, CSS und Vanilla JavaScript** (ES-Module) – keine Frameworks,
  keine Build-Tools, kein Backend.
- **Web Crypto API** des Browsers: `crypto.getRandomValues()` für alle Zufallswerte,
  `crypto.subtle.digest('SHA-1')` für die Leak-Prüfung.
- **[zxcvbn-ts](https://github.com/zxcvbn-ts/zxcvbn)** 4.x – Passwort-Stärkeschätzung
  (`@zxcvbn-ts/core`, `@zxcvbn-ts/language-common`, `@zxcvbn-ts/language-de`,
  `@zxcvbn-ts/language-en`). **MIT-Lizenz**, Copyright (c) 2012-2016 Dan Wheeler and
  Dropbox, Inc., Copyright (c) 2021 @zxcvbn-ts.
  Enthält **fastest-levenshtein** (MIT, Copyright (c) 2020 Kasper Unn Weihe).
  Die Wörterbuchdaten der Sprachpakete stammen u. a. aus OpenSubtitles via OPUS
  (ODC-BY), Wikipedia, Mark Burnetts Passwortliste und der EFF-Wortliste.
  Alle Dateien liegen lokal in [`js/vendor/`](js/vendor/) – Details, Versionen und
  Original-Lizenzhinweise siehe [`js/vendor/README.md`](js/vendor/README.md).
- **[Have I Been Pwned – Pwned Passwords API](https://haveibeenpwned.com/API/v3#PwnedPasswords)**
  von Troy Hunt für die Leak-Prüfung (automatisch nach einer kurzen Tipp-Pause, mit k-Anonymität).

## Quellen und Lizenzen der Daten

| Datei | Inhalt | Quelle | Lizenz |
|---|---|---|---|
| [`data/wordlist-en.txt`](data/wordlist-en.txt) | 7'776 englische Wörter | „EFF Large Wordlist for Passphrases“ der **Electronic Frontier Foundation (EFF)**, <https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases> (Datei: <https://www.eff.org/files/2016/07/18/eff_large_wordlist.txt>) | [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) |
| [`data/wordlist-de.txt`](data/wordlist-de.txt) | 5'785 deutsche Wörter | Liste `de-7776-v1.txt` aus **[dys2p/wordlists-de](https://github.com/dys2p/wordlists-de)** (Commit `5eba8ae`) | wahlweise Unlicense, CC0 1.0 oder BSD-3-Clause (hier: CC0 1.0) |
| [`data/common-passwords.txt`](data/common-passwords.txt) | rund 140'000 häufige Passwörter in 33 Abschnitten | Weltweit, Deutsch, Französisch, Chinesisch und 27 weitere Sprachen aus **[SecLists](https://github.com/danielmiessler/SecLists)** von Daniel Miessler (Commit `c205c36`; u. a. Mark Burnetts „10 Million Passwords“, Pwdb-Public); dazu eine **Datenleak-Liste** mit den 100'000 häufigsten Passwörtern aus einer vom Team bereitgestellten Leak-Sammlung (RockYou), ohne E-Mail-Adressen | SecLists: [MIT](https://github.com/danielmiessler/SecLists/blob/master/LICENSE); Leak-Daten ohne Lizenz – Details in [`docs/daten.md`](docs/daten.md) |

**Änderungen an den Daten:**

- *Englische Liste:* Nur die Würfelzahlen entfernt (ein Wort pro Zeile), sonst unverändert.
  Die EFF gibt auf der Veröffentlichungsseite CC BY 3.0 US an; die allgemeinen
  Website-Bedingungen der EFF nennen inzwischen CC BY 4.0. Beide verlangen die
  Namensnennung, die mit diesem Abschnitt erfolgt.
- *Deutsche Liste:* Auf Wörter mit 4–9 Buchstaben gefiltert und 20 für ein junges
  Publikum unpassende Wörter entfernt (z. B. Gewalt, Schimpfwörter). Die Quelle
  enthält bereits keine Umlaute und kein „ß“. Dadurch hat die Liste 5'785 statt
  7'776 Wörter (12.5 statt 12.9 Bit pro Wort) – die Seite rechnet mit der
  tatsächlichen Grösse.
- *Passwortliste:* Die Quell-Listen wurden zu einer Datei mit Abschnitten (`# Liste: <Name>`) zusammengefügt; Einträge, die wie E-Mail-Adressen aussehen, wurden entfernt.

Wie die Listen genau erstellt wurden, steht in [`docs/daten.md`](docs/daten.md).

## Datenschutz

- Alle Passwörter, Passphrasen und PINs werden **im Browser** erzeugt bzw. geprüft.
- Eingegebene Passwörter werden **nie gespeichert** (kein localStorage, keine Cookies),
  **nie geloggt** und **nie im Klartext gesendet**.
- **Kein Tracking, keine Analytics, keine Cookies.** Es werden keine Schriften, Skripte
  oder Bilder von fremden Servern geladen. Eine Content-Security-Policy in der
  `index.html` erzwingt das zusätzlich.
- Die **einzige Verbindung nach aussen** ist die Suche in Datenleaks im Tab „Prüfen“:
  Sobald man kurz nicht mehr tippt, werden die **ersten 5 Zeichen des SHA-1-Hashes**
  an `api.pwnedpasswords.com` geschickt. Das Passwort selbst und der vollständige Hash
  verlassen das Gerät nie (k-Anonymität, siehe [`docs/leak-pruefung.md`](docs/leak-pruefung.md)).
- Gespeichert wird nur die Wahl zwischen Hell- und Dunkelmodus (im localStorage des
  Browsers, ohne persönliche Daten).
- GitHub Pages als Hoster kann technisch bedingt Zugriffe protokollieren
  (z. B. IP-Adressen); siehe die Datenschutzerklärung von GitHub.

## Dokumentation

Die technische Dokumentation liegt im Ordner [`docs/`](docs/):

- [Aufbau des Codes](docs/aufbau.md)
- [Passwort-, Passphrasen- und PIN-Generator](docs/generatoren.md)
- [Entropieberechnung](docs/entropie.md)
- [Passwort-Prüfer und Leak-Prüfung](docs/leak-pruefung.md)
- [Herkunft und Aufbereitung der Daten](docs/daten.md)

Die verbindlichen Projektregeln stehen in [`CLAUDE.md`](CLAUDE.md).

## Team

| Name | Rolle |
|---|---|
| **Diar** | Projektleiter |
| **Lars** | Stellvertretender Projektleiter |
| **Linus** | Website-Hosting |

Alle drei sind zuständig für Features, Dokumentation und Code-Entwicklung.

## Lizenz

Der Code des Passwortinators steht unter der [MIT-Lizenz](LICENSE).
Für die Daten in `data/` und die Bibliotheken in `js/vendor/` gelten die oben
genannten Lizenzen.
