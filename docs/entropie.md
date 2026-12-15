# Entropieberechnung

## Was ist Entropie?

Die Entropie in **Bit** sagt, wie viele Möglichkeiten ein Angreifer im
schlimmsten Fall durchprobieren muss:

> Entropie = log₂(Anzahl möglicher Ergebnisse)

Jedes zusätzliche Bit **verdoppelt** die Zahl der Möglichkeiten.
40 Bit sind rund 1 Billion Möglichkeiten, 80 Bit rund 1 Quadrillion
(10²⁴).

Die Formel gilt nur, wenn das Ergebnis **wirklich zufällig** gewählt wurde –
also für die Generatoren des Passwortinators. Für selbst ausgedachte Passwörter
ist sie viel zu optimistisch; dafür gibt es den Prüfer mit zxcvbn.

## Passwort

Ohne Mindestanforderung:

> Entropie = Länge × log₂(Zeichenvorrat)

Beispiel: 16 Zeichen aus 90 Zeichen → 16 × 6.49 ≈ 103.9 Bit.

Weil jede gewählte Zeichengruppe mindestens einmal vorkommen muss, sind ein
paar Passwörter ungültig. `berechneEntropie()` in `js/generator.js` zieht diesen
Anteil exakt ab (Inklusions-Exklusions-Prinzip):

> Anteil gültig = Σ über alle Teilmengen S der Gruppen: (−1)^(Anzahl Gruppen in S) × ((V − Z(S)) / V)^L
>
> Entropie = L × log₂(V) + log₂(Anteil gültig)

Dabei ist L die Länge, V der Zeichenvorrat und Z(S) die Anzahl Zeichen in den
Gruppen von S. Anschaulich: Man zählt alle Passwörter, zieht die ab, denen eine
Gruppe fehlt, zählt die wieder dazu, denen zwei Gruppen fehlen (die wurden
doppelt abgezogen), und so weiter. Beispiel: 16 Zeichen, alle vier Gruppen → 103.6 Bit statt 103.9 Bit.
Bei 8 Zeichen ist der Unterschied grösser (50.9 statt 51.9 Bit).

## Passphrase

> Entropie = Anzahl Wörter × log₂(Listengrösse) + log₂(100), falls eine Zahl angehängt wird

- Die **Listengrösse** wird aus der tatsächlich geladenen Liste berechnet
  (nach dem Entfernen von Leerzeilen und Duplikaten), nicht fest einprogrammiert.
- Englisch (EFF): 7’776 Wörter → 12.9 Bit pro Wort.
- Deutsch: 5’785 Wörter → 12.5 Bit pro Wort.
- Zahl 0–99: log₂(100) ≈ 6.6 Bit.
- Grossschreibung und Trennzeichen zählen **nicht**, weil ein Angreifer die
  Einstellungen kennen könnte.

Beispiel: 5 deutsche Wörter → 5 × 12.5 ≈ 62.5 Bit; mit Zahl ≈ 69.1 Bit.

Bei Listen mit weniger als 2’000 Wörtern (Platzhalter) wird keine Entropie,
sondern ein Warnhinweis angezeigt.

## PIN

> Mögliche Kombinationen = 10^Länge

Die Seite zeigt diese Zahl an. Durch das Aussortieren unsicherer Muster wird
die Zahl leicht kleiner (bei 4 Ziffern: 9’062 statt 10’000), dafür fallen genau
die PINs weg, die Angreifer zuerst ausprobieren.

## Stufen der Stärkeanzeige

Die Generatoren ordnen die Entropie fünf Stufen zu (`stufeAusBits()` in
`js/main.js`). Die Stufen entsprechen der Punktzahl 0–4 im Prüfer
(siehe [`leak-pruefung.md`](leak-pruefung.md)):

| Entropie | Stufe | Anzeige |
|---|---|---|
| unter 30 Bit | 0 | Sehr schwach |
| 30 bis unter 45 Bit | 1 | Schwach |
| 45 bis unter 60 Bit | 2 | Mittel |
| 60 bis unter 100 Bit | 3 | Stark |
| ab 100 Bit | 4 | Sehr stark |

Die Grenzen sind bewusst einfach gewählt: Ab etwa 60 Bit ist ein zufälliges
Passwort gegen Online-Angriffe und gängige Offline-Angriffe gut geschützt.
„Sehr stark“ (und damit der Erfolg „Erfolg freigeschaltet“) gibt es erst ab
100 Bit – das sind z. B. 16 zufällige Zeichen aus allen Zeichenarten
(104 Bit) oder 8 zufällige Wörter aus der deutschen Liste (100 Bit).
12 Zeichen (78 Bit) sind „Stark“, aber noch nicht „Sehr stark“.
Verglichen wird der gerundete Wert, damit Anzeige und Stufe zusammenpassen.
