# Lokale Bibliotheken (js/vendor)

Alle Bibliotheken liegen lokal im Repository, damit zur Laufzeit keine
Drittanbieter-Server (CDNs) kontaktiert werden.

## zxcvbn-ts

Passwort-Stärkeschätzung, TypeScript-Neuauflage von Dropbox' zxcvbn.

| Datei | npm-Paket | Version | Lizenz |
|---|---|---|---|
| `zxcvbn-ts/core.js` | `@zxcvbn-ts/core` | 4.3.0 | MIT |
| `zxcvbn-ts/language-common.js` | `@zxcvbn-ts/language-common` | 4.2.0 | MIT (Daten: siehe Hinweise) |
| `zxcvbn-ts/language-de.js` | `@zxcvbn-ts/language-de` | 4.1.2 | MIT (Daten: siehe Hinweise) |
| `zxcvbn-ts/language-en.js` | `@zxcvbn-ts/language-en` | 4.1.2 | MIT (Daten: siehe Hinweise) |

- Projekt: <https://github.com/zxcvbn-ts/zxcvbn>
- Lizenztext: [`zxcvbn-ts/LICENSE.txt`](zxcvbn-ts/LICENSE.txt)
  (Copyright (c) 2012-2016 Dan Wheeler and Dropbox, Inc.; Copyright (c) 2021 @zxcvbn-ts)
- `core.js` enthält eingebettet die Bibliothek **fastest-levenshtein** 1.0.16
  (MIT, Copyright (c) 2020 Kasper Unn Weihe), Lizenz:
  [`zxcvbn-ts/LICENSE-fastest-levenshtein.txt`](zxcvbn-ts/LICENSE-fastest-levenshtein.txt)
- Die Sprachpakete enthalten Wörterbuchdaten aus Drittquellen (u. a. OpenSubtitles
  via OPUS unter ODC-BY, Mark Burnetts 10-Millionen-Passwortliste, EFF-Wortliste,
  Wikipedia). Die Original-Hinweise der Pakete liegen unverändert in
  [`zxcvbn-ts/notices/`](zxcvbn-ts/notices/) und müssen bei einer Weitergabe
  erhalten bleiben.

### Herkunft der Dateien

Die Dateien sind die fertigen Browser-Builds (IIFE, `dist/zxcvbn-ts.js`) aus den
npm-Paketen. Sie wurden so erzeugt:

```sh
mkdir -p tmp/npm && cd tmp/npm
npm init -y
npm install --ignore-scripts @zxcvbn-ts/core @zxcvbn-ts/language-common @zxcvbn-ts/language-de @zxcvbn-ts/language-en
# danach je Paket dist/zxcvbn-ts.js nach js/vendor/zxcvbn-ts/<paket>.js kopieren
```

Einzige Änderung: Die letzte Zeile `//# sourceMappingURL=zxcvbn-ts.js.map`
wurde entfernt, weil die Source-Maps nicht mitgeliefert werden.
Der Ordner `tmp/` steht in der `.gitignore`.
