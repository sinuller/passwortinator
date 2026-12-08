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

## data/common-passwords.txt – häufige Passwörter (mehrere Listen)

Eine Datei mit Abschnitten. Eine Zeile `# Liste: <Name>` beginnt einen neuen
Abschnitt, innerhalb eines Abschnitts sind die Passwörter nach Häufigkeit sortiert.
Alle Einträge, die wie eine E-Mail-Adresse aussehen (`@name.endung`), wurden entfernt.

| Abschnitt | Einträge | Quelle (SecLists, Commit `c205c36a445bff37f8e58a9ec829105cd4975c58`) |
|---|---|---|
| weltweit | 9’999 | `Common-Credentials/xato-net-10-million-passwords-10000.txt` (Mark Burnett, gemeinfrei) |
| weltweit, neuere Datenleaks | 9’999 | `Common-Credentials/Pwdb_top-10000.txt` (Pwdb-Public) |
| Deutsch | 10’007 | Zuerst `Language-Specific/German_Pwdb_common-password-list-top-150.txt`, danach `Language-Specific/German_common-password-list-top-10000.txt`, ohne Doppelte (so steht z. B. «hallo» auf Platz 9) |
| Französisch | 5’000 | `Language-Specific/French-common-password-list-top-5000.txt` (richelieu) |
| Chinesisch | 1’000 | `Language-Specific/Chinese-common-password-list-top-1000.txt` |
| 27 weitere Sprachen | je 150 | `Language-Specific/<Sprache>_Pwdb_common-password-list-top-150.txt` (Italienisch, Spanisch, Portugiesisch, Dänisch, Schwedisch, Norwegisch, Finnisch, Isländisch, Estnisch, Lettisch, Litauisch, Polnisch, Slowakisch, Kroatisch, Ungarisch, Griechisch, Türkisch, Russisch, Ukrainisch, Hebräisch, Hindi, Indonesisch, Malaiisch, Thailändisch, Japanisch, Mandarin, Kantonesisch) |
| Datenleak-Liste (Top 100'000) | 100’000 | Die ersten 100’000 Zeilen der vom Team bereitgestellten Datei `rockyou.txt` (Datenleak der Firma RockYou, 2009; nach Häufigkeit sortiert) |

SecLists steht unter der MIT-Lizenz. Die RockYou-Daten stammen aus einem Datenleak
und haben keine Lizenz; das Team hat sich bewusst für ihre Verwendung entschieden.

**Warum nicht die ganze RockYou-Liste?** Sie hat 14.3 Millionen Einträge (133 MB).
Das ist grösser als die 100-MB-Grenze von GitHub und viel zu viel, um es im Browser
zu laden. Eine Stichprobe von 60 Passwörtern, gleichmässig über die ganze Liste
verteilt, ergab: **Alle 60 kennt „Have I Been Pwned“ bereits.** Die automatische
Leak-Suche deckt die komplette Liste also schon ab; lokal liegen die 100’000
häufigsten, damit sie auch offline erkannt werden.

Eine weitere angebotene Liste (`pass-30.txt`, 6.5 Millionen Einträge) wird nicht
verwendet: Herkunft unbekannt, alphabetisch statt nach Häufigkeit sortiert und
mit über 5’000 echten E-Mail-Adressen.

So wurde die Datei erstellt (gekürzt):

```sh
abschnitt() { echo "# Liste: $1"; tr -d '\r' < "$2" | grep -vE "@[a-z0-9-]+[.][a-z]+" | grep -v '^$' | grep -v '^#'; }
{ abschnitt "weltweit" xato-net-10-million-passwords-10000.txt
  abschnitt "Deutsch" German_common-password-list-top-10000.txt
  # … weitere Abschnitte …
  echo "# Liste: Datenleak-Liste (Top 100'000)"
  head -100500 rockyou.txt | tr -d '\r' | grep -v '^$' | grep -viE "@[a-z0-9-]+[.][a-z]{2,}" | grep -v '^#' | head -100000
} > data/common-passwords.txt
```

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
