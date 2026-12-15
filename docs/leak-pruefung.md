# Passwort-Prüfer und Leak-Prüfung

Der Prüfer (`js/checker.js`) kombiniert drei voneinander unabhängige Prüfungen.
Die ersten beiden laufen bei jeder Eingabe lokal, die dritte automatisch, sobald die Eingabe
700 Millisekunden ruht. Alle drei fliessen in eine gemeinsame Bewertung ein.

## 1. Stärkebewertung mit zxcvbn-ts

[zxcvbn-ts](https://github.com/zxcvbn-ts/zxcvbn) schätzt, wie viele Versuche
ein Angreifer braucht. Es erkennt Wörter aus Wörterbüchern (Deutsch, Englisch,
Namen, Wikipedia), häufige Passwörter, Tastaturmuster, Datumsangaben,
Wiederholungen, Zeichenfolgen und l33t-Ersetzungen (z. B. `P@ssw0rt`).

- **Laden:** Die vier Browser-Dateien in `js/vendor/zxcvbn-ts/` (zusammen rund
  2.7 MB, von GitHub Pages komprimiert ausgeliefert) werden erst beim ersten
  Öffnen des Tabs „Prüfen“ als normale `<script>`-Elemente nachgeladen. Sie
  stellen `window.zxcvbnts` bereit.
- **Einrichtung:** `new ZxcvbnFactory({ translations, graphs, dictionary,
  useLevenshteinDistance: true })` mit den Wörterbüchern aus
  `language-common`, `language-de` und `language-en`.
- **Übersetzung:** Eigene deutsche Texte (`UEBERSETZUNG` in `checker.js`) in
  Schweizer Schreibweise und Du-Form. Das mitgelieferte deutsche Sprachpaket
  verwendet „ß“ und die Sie-Form.
- **Ausgabe:**
  - Punktzahl 0–4 (`score`) mit Herzen (1–5 Leben). **Ausnahme:** zxcvbn
    vergibt die Höchstnote 4 schon ab 10^10 geschätzten Versuchen (z. B. für
    12 zufällige Zeichen). Der Passwortinator zeigt „Sehr stark“ erst ab
    10^16 Versuchen (`MIN_LOG10_SEHR_STARK`, so viel wie 16 zufällige Zeichen),
    sonst „Stark“ mit dem Tipp „Fast geschafft …“,
  - geschätzte Knackzeit (`crackTimes.offlineSlowHashingXPerSecond`, also ein
    Angreifer mit 10’000 Versuchen pro Sekunde gegen einen gut geschützten,
    langsamen Hash),
  - Warnung und Verbesserungsvorschläge (`feedback`), ergänzt um einen eigenen
    Tipp bei weniger als 12 Zeichen.

## 2. Liste häufiger Passwörter

`data/common-passwords.txt` enthält rund 140’000 häufige Passwörter in Abschnitten
(`# Liste: weltweit`, `# Liste: Deutsch`, … `# Liste: Datenleak-Liste (Top 100'000)`).
Innerhalb jedes Abschnitts gilt: Reihenfolge = Häufigkeit. Die Datei (ca. 1.1 MB,
komprimiert ca. 0.6 MB) wird beim Öffnen des Tabs geladen und in eine `Map`
(Passwort → Platz und Name der Liste) umgewandelt.

- Gesucht wird zuerst genau, dann in Kleinbuchstaben.
- Steht ein Passwort in mehreren Listen, gewinnt die Liste mit dem höchsten
  Vorrang: **Deutsch**, dann **weltweit**, dann die **Datenleak-Liste**, dann die
  übrigen Sprachen. Innerhalb gleichen Vorrangs zählt der bessere Platz.
  So erscheint z. B. «hallo» als Platz 9 der Liste «Deutsch» und nicht als
  Treffer in einer zufälligen anderen Sprache.
- **Treffer:** Die Bewertung wird auf **0 „Sehr schwach“** heruntergestuft,
  die Knackzeit auf „sofort“ gesetzt. In den Tipps steht, wie die Bewertung
  ohne Treffer gelautet hätte.
- Die Liste funktioniert auch offline.
- Hat die Liste weniger als 5’000 Einträge, wird ein Platzhalter-Hinweis angezeigt.

Diese Prüfung ist unabhängig von zxcvbn (das eine eigene, andere Passwortliste
hat) und von der Leak-Prüfung.

## 3. Leak-Prüfung mit Have I Been Pwned (k-Anonymität)

Der Dienst [Have I Been Pwned](https://haveibeenpwned.com/Passwords) von Troy Hunt
kennt Hunderte Millionen Passwörter aus echten Datenleaks. Damit man ihm das
eigene Passwort **nicht verraten** muss, verwendet die API das Verfahren
**k-Anonymität**:

```
Passwort  ──SHA-1 (lokal)──►  5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
                              └─┬─┘└───────────────┬──────────────────┘
                          Anfang (5)        Rest (35) – bleibt im Browser
                                │
       GET https://api.pwnedpasswords.com/range/5BAA6
                                │
       Antwort: alle bekannten Hash-Reste mit diesem Anfang, z. B.
         003D68EB55068C33ACE09247EE4C639306B:3
         1E4C9B93F3F0682250B6CF8331B7EE68FD8:52373976   ◄── lokaler Vergleich
         …  (mehrere hundert Zeilen)
```

1. `crypto.subtle.digest('SHA-1', …)` berechnet den Hash im Browser.
2. Nur die **ersten 5 Hex-Zeichen** werden gesendet. Dazu passen sehr viele
   verschiedene Passwörter – der Server weiss nicht, welches gemeint ist.
3. Der Header `Add-Padding: true` lässt den Server die Antwort mit
   Scheineinträgen (Anzahl 0) auffüllen, damit auch die Grösse der Antwort
   nichts verrät.
4. Der Browser sucht den Rest des Hashes in der Antwort und zeigt an, wie oft
   das Passwort in Leaks vorkam.

Weitere Massnahmen:

- Die Prüfung startet **automatisch nach einer Tipp-Pause von 700 ms**, nicht bei jedem
  Tastendruck. Antworten werden pro Hash-Anfang im Arbeitsspeicher zwischengespeichert
  (nur die öffentliche Server-Antwort, kein Passwort), damit beim Hin-und-her-Tippen
  nicht erneut gefragt wird.
- Wird das Passwort gefunden, stuft der Prüfer die Bewertung auf **0 „Sehr schwach“**
  herunter. Die Anzahl Treffer steht in der Zeile „In Datenleaks“.
- Bei Fehlern erscheint eine gelbe Box mit dem Knopf „Nochmals versuchen“. Offline wird
  gar nicht erst angefragt.
- `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `cache: 'no-store'`.
- Ändert man das Passwort während der Abfrage, wird die alte Antwort verworfen.
- Fehler werden freundlich angezeigt: ohne Internetverbindung („Bist du mit dem
  Internet verbunden?“), bei Serverfehlern („Versuch es in ein paar Minuten
  nochmals“) und wenn die Seite nicht über https/localhost läuft
  (Web Crypto ist dann nicht verfügbar).
- Die Content-Security-Policy erlaubt Verbindungen nur zu
  `https://api.pwnedpasswords.com`.

> SHA-1 gilt heute nicht mehr als sicher für Signaturen. Hier wird es nur als
> Nachschlage-Schlüssel verwendet, weil die API so aufgebaut ist. Der Schutz
> kommt von der k-Anonymität, nicht von SHA-1.

## Eine gemeinsame Warnung

Trifft die Liste, die Leak-Prüfung oder beides zu, erscheint **genau eine** rote
Box „Achtung: Dieses Passwort ist bekannt und unsicher!“. Darin stehen alle
Gründe als Aufzählung, zum Beispiel:

- Es kam 355'187-mal in Datenleaks vor.
- Es gehört zu den häufigsten Passwörtern (Platz 9 der Liste «Deutsch»).

Früher gab es dafür zwei getrennte Boxen; das war für Laien verwirrend.

**Warum beides?** Die lokale Liste antwortet sofort, funktioniert offline und
nennt einen Platz. Have I Been Pwned kennt dagegen über 900 Millionen
Passwörter – auch solche, die in keiner Liste stehen (z. B. «sunshine1985»:
nicht in der Liste, aber 3'069-mal in Leaks).

## Datenschutz im Prüfer

- Das Passwort steht nur im Eingabefeld. Es wird nicht in Variablen
  zwischengespeichert, nicht in `localStorage` geschrieben und nicht geloggt.
- Konsolenmeldungen (`console.warn`) enthalten nur technische Fehlertexte,
  nie das Passwort.
- `autocomplete="off"` und `spellcheck="false"` verhindern, dass der Browser
  das Passwort für Vorschläge oder die Rechtschreibprüfung verwendet.
