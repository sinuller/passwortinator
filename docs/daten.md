# Herkunft und Aufbereitung der Daten

Alle Listen liegen in `data/`, sind UTF-8-kodiert und enthalten **einen Eintrag
pro Zeile** (Zeilenende LF). Zeilen, die mit `#` beginnen, werden von der Seite
als Kommentar ignoriert.

Lizenzangaben und Namensnennung: siehe [README.md](../README.md#quellen-und-lizenzen-der-daten).

## data/wordlist-en.txt – EFF Large Wordlist

- Quelle: <https://www.eff.org/files/2016/07/18/eff_large_wordlist.txt>
- Urheber: Electronic Frontier Foundation, Lizenz CC BY 3.0 US
- Original: 7’776 Zeilen im Format `11111<Tab>abacus`
- Aufbereitung: nur die Würfelzahl entfernt.

```sh
cut -f2 eff_large_wordlist.txt | tr -d '\r' > data/wordlist-en.txt
```

## data/wordlist-de.txt – deutsche Wortliste

- Quelle: `de-7776-v1.txt` aus <https://github.com/dys2p/wordlists-de>,
  Commit `5eba8aecb872a7dc390458eaa4a4ebdbcf88b70d`
- Lizenz: wahlweise Unlicense, CC0 1.0 oder BSD-3-Clause
- Eigenschaften der Quelle: 7’776 Wörter, nur Kleinbuchstaben a–z, keine
  Umlaute und kein „ß“, keine Eigennamen, keine stark negativ besetzten Wörter.

Geprüfte und verworfene Alternativen:

| Quelle | Grund |
|---|---|
| `diceware_german.txt` (A. G. Reinhold) | Lizenz unklar, enthält Sonderzeichen, Zahlen und Nicht-Wörter |
| klamann/diceware-dereko | Repository unter Unlicense, aber aus der DeReKo-Wortliste (IDS Mannheim) abgeleitet; ob deren Nutzungsbedingungen eine freie Weitergabe erlauben, ist nicht eindeutig geklärt |
| Hunspell/igerman98 | GPL – passt nicht gut zu einem MIT-Projekt |

Aufbereitung:

1. Nur Wörter mit **4 bis 9 Buchstaben** behalten (Vorgabe des Projekts) → 5’805 Wörter.
2. Für ein junges Publikum unpassende Wörter entfernt (20 Stück):
   `abtreiben arsch bekriegen besoffen deppen ermorden gehasst gewehr halbnackt hassen
   hassliebe hasst kotzen nackt qualvoll sargnagel saufen sterben wollust zicken`
3. Sicherheitshalber nur `^[a-z]{4,9}$` zulassen, sortieren, Duplikate entfernen.

Ergebnis: **5’785 Wörter** (12.5 Bit pro Wort).

```sh
awk 'length($0)>=4 && length($0)<=9' de-7776-v1.txt \
  | grep -vxFf ausschluss.txt \
  | LC_ALL=C grep -E '^[a-z]{4,9}$' | sort -u > data/wordlist-de.txt
```

## data/common-passwords.txt – 10'000 häufigste Passwörter

- Quelle: `Passwords/Common-Credentials/xato-net-10-million-passwords-10000.txt`
  aus <https://github.com/danielmiessler/SecLists>,
  Commit `c205c36a445bff37f8e58a9ec829105cd4975c58`
- Lizenz: SecLists steht unter MIT. Die Daten stammen aus Mark Burnetts
  „10 Million Passwords“-Datensatz, den er als gemeinfrei veröffentlicht hat.
- Sortiert nach Häufigkeit (Zeile 1 = häufigstes Passwort).
- Aufbereitung: keine (Datei unverändert übernommen).

## Häufige PINs (in js/pin.js)

Die 25 häufigsten 4-stelligen PINs stammen aus
`Passwords/Common-Credentials/four-digit-pin-codes-sorted-by-frequency-withcount.csv`
aus SecLists (gleicher Commit). Ergänzt durch wenige, von Hand gewählte
6-stellige Tastenmuster (z. B. `147258`, `159753`). Die Liste ist nur eine
zusätzliche Sicherung – die meisten unsicheren PINs erkennen die Regeln.

## Eine Liste ersetzen

Soll eine Liste ausgetauscht werden, genügt es, die Datei in `data/` zu
ersetzen (gleicher Dateiname, UTF-8, ein Eintrag pro Zeile). Die Seite berechnet
die Listengrösse beim Laden selbst. Bei Wortlisten unter 2’000 Wörtern bzw.
Passwortlisten unter 5’000 Einträgen zeigt sie einen Platzhalter-Hinweis.
