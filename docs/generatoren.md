# Passwort-, Passphrasen- und PIN-Generator

## Grundlage: sicherer Zufall

Alle Zufallswerte kommen aus `crypto.getRandomValues()`, dem kryptografisch
sicheren Zufallsgenerator des Browsers. `Math.random()` ist verboten, weil es
nicht für Sicherheitszwecke gedacht und unter Umständen vorhersagbar ist.

### Rejection Sampling gegen Modulo-Bias

`crypto.getRandomValues()` liefert Zufallszahlen von 0 bis 2³² − 1
(4’294’967’296 mögliche Werte). Um daraus eine Zahl von 0 bis `max − 1` zu machen,
liegt `wert % max` nahe. Ist 2³² aber kein Vielfaches von `max`, kommen kleine
Ergebnisse minimal häufiger vor (**Modulo-Bias**).

Beispiel mit kleinen Zahlen: Ein Zufallswert von 0–9 soll auf 0–2 abgebildet
werden. `0,3,6,9 → 0`, `1,4,7 → 1`, `2,5,8 → 2` – die 0 kommt öfter vor.

Lösung in `zufallsIndex(max)` (`js/main.js`):

```js
const grenze = 2 ** 32 - (2 ** 32 % max); // grösstes Vielfaches von max
do {
  crypto.getRandomValues(puffer);
} while (puffer[0] >= grenze);            // Rest verwerfen, neu ziehen
return puffer[0] % max;
```

Werte ab der Grenze werden verworfen. Danach ist jedes Ergebnis exakt gleich
wahrscheinlich. Weil die Grenze immer mehr als die Hälfte aller Werte umfasst,
braucht es im Durchschnitt weniger als zwei Versuche.

## Passwort-Generator (`js/generator.js`)

**Zeichengruppen**

| Gruppe | Zeichen | Anzahl |
|---|---|---|
| Grossbuchstaben | `A–Z` | 26 |
| Kleinbuchstaben | `a–z` | 26 |
| Zahlen | `0–9` | 10 |
| Sonderzeichen | `!#$%&()*+,-./:;<=>?@[]^_{\|}~` | 28 |

Anführungszeichen, Backslash, Backtick und Leerzeichen sind bewusst nicht
dabei, weil sie in manchen Formularen oder beim Abtippen Probleme machen.

Mit „Ähnliche Zeichen ausschliessen“ werden `I l 1 | O o 0` entfernt.

**Ablauf**

1. Alle gewählten Gruppen zu einem Zeichenvorrat zusammenfügen.
2. Jedes Zeichen einzeln mit `zufallsIndex(vorrat.length)` ziehen.
3. Prüfen, ob jede gewählte Gruppe mindestens einmal vorkommt.
   Falls nicht: **das ganze Passwort verwerfen und neu ziehen.**

Warum verwerfen statt „ein Zeichen pro Gruppe einsetzen und mischen“?
Beim Verwerfen bleibt jedes gültige Passwort exakt gleich wahrscheinlich – es
entsteht kein Muster, und die Entropie lässt sich genau berechnen
(siehe [entropie.md](entropie.md)). Bei mindestens 8 Zeichen sind fast immer
nur ein oder zwei Durchgänge nötig.

Ist keine Gruppe gewählt, erscheint ein freundlicher Hinweis und der
Kopieren-Knopf wird deaktiviert.

**Stärkeanzeige:** Für zufällig erzeugte Passwörter ist die Entropie die
ehrlichste Masszahl. zxcvbn ist für von Menschen ausgedachte Passwörter gemacht
und wird deshalb nur im Prüfer verwendet.

## Passphrasen-Generator (`js/passphrase.js`)

Prinzip **Diceware**: Man würfelt pro Wort fünfmal und schlägt das Wort in
einer Liste mit 6⁵ = 7’776 Einträgen nach. Der Passwortinator ersetzt die
Würfel durch `zufallsIndex(listengrösse)` – das funktioniert mit jeder
Listengrösse.

**Ablauf**

1. Beim ersten Öffnen des Tabs wird die Wortliste per `fetch()` aus `data/`
   geladen (relativer Pfad).
2. Bereinigung: Leerzeichen am Rand entfernen, leere Zeilen und Zeilen mit `#`
   überspringen, **Duplikate entfernen** (`Set`).
3. Für jedes Wort: `woerter[zufallsIndex(woerter.length)]`.
4. Optional: ersten Buchstaben gross schreiben, Zahl 0–99 anhängen
   (`zufallsIndex(100)`).
5. Wörter mit dem gewählten Trennzeichen verbinden.

**Fehlerbehandlung:** Fehlt eine Datei oder ist sie leer, erscheint eine rote
Meldung („Die deutsche Wortliste konnte leider nicht geladen werden …“), die
Knöpfe werden deaktiviert. Wird die Seite per Doppelklick (`file://`)
geöffnet, gibt es den Tipp, einen Webserver zu verwenden.

**Platzhalterlisten:** Hat die geladene Liste weniger als 2’000 Wörter, wird
statt einer Entropie ein deutlicher Warnhinweis angezeigt.

Hinweis: Die EFF-Liste enthält vier Wörter mit Bindestrich (`drop-down`,
`felt-tip`, `t-shirt`, `yo-yo`). Sie wurden unverändert übernommen.

## PIN-Generator (`js/pin.js`)

Jede Ziffer wird mit `zufallsIndex(10)` gezogen. Danach prüft
`unsichererGrund(pin)` die PIN. Ist sie unsicher, wird sie verworfen und neu
gezogen (ebenso Doppelte bei mehreren PINs).

| Regel | Beispiele | Umsetzung |
|---|---|---|
| Alle Ziffern gleich | `0000`, `111111` | regulärer Ausdruck `^(\d)\1*$` |
| Auf-/absteigende Folge | `1234`, `98765`, `7890`, `2468` | Abstand zwischen zwei Ziffern ist immer gleich (modulo 10) |
| Wiederholtes Muster | `1212`, `123123`, `45454` | Es gibt eine Periode p ≤ Länge/2 mit `pin[i] = pin[i−p]` |
| Jahreszahl (nur 4-stellig) | `1987`, `2024` | 1900–2099 |
| Datum | `2412` (TTMM), `1224` (MMTT), `241299` (TTMMJJ) | 4 Ziffern: TTMM, MMTT; 6 Ziffern: TTMMJJ, MMTTJJ, JJMMTT, MMJJJJ; 8 Ziffern: TTMMJJJJ, MMTTJJJJ, JJJJMMTT (Tag 01–31, Monat 01–12, Jahr 1900–2099) |
| Häufige PIN | `1004`, `2580`, `6969` | Top 25 der 4-stelligen PINs aus SecLists (`four-digit-pin-codes-sorted-by-frequency-withcount.csv`) plus einige typische 6-stellige Tastenmuster |

Von den 10’000 möglichen 4-stelligen PINs werden so 938 ausgeschlossen.

Die Seite zeigt die Zahl der möglichen Kombinationen (10^Länge) und den
Hinweis, dass PINs nur zusammen mit einer Sperre nach Fehlversuchen sicher sind.
