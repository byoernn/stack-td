# Stack & Siege

Stand: 01.01.2027 · Status: spielbar, Version 1.11.6

**[▶ Jetzt im Browser spielen](https://stack-td.byoernn.workers.dev)**: kostenlos, ohne Installation, auf Desktop und Handy.

[![Stack & Siege – Spielszene](docs/screenshot.jpg)](https://stack-td.byoernn.workers.dev)

Stack & Siege verbindet Tower Defense mit einem Kartenspiel. Du baust Türme auf Runensockeln und lädst deinen Stack mit Monstern und Zaubern. Dann schickst du die Welle gegen die feindliche Burg. In der Endlosen Belagerung hältst du so viele Wellen wie möglich.

- **Story:** 8 Kapitel. Jedes Kapitel erklärt eine Funktion und schaltet die nächste frei.
- **Feldzug:** Duell gegen die KI in 7 Feldzug-Stufen, von Knappe bis Weltenende.
- **Endlose Belagerung:** klassisches Tower Defense, Welle für Welle.
- **Sammlung:** Karten mit 1 bis 5 Sternen, Booster für erspieltes Gold, Schmiede, freier Deckbau.
- Deutsch und Englisch. Keine Werbung, keine Käufe, kein Tracking. Läuft offline. Empfohlen ab 12 Jahren.

## Spielen

| Weg | So geht es |
| --- | --- |
| Browser | https://stack-td.byoernn.workers.dev öffnen |
| Als App (PWA) | Im Browser „App installieren“ oder „Zum Home-Bildschirm“ wählen |
| TrueGames-App | Stack & Siege im Katalog der TrueGames-App wählen |

Wenn etwas nicht funktioniert, nutze die Diagnose:

1. Tippe auf **?** und dann auf **Diagnose**.
2. Tippe auf **Diagnose einschalten**. Oben erscheint ein Band mit der Lauf-ID.
3. Spiele, bis der Fehler auftritt.
4. Tippe im Band auf **Datei speichern**.
5. Schicke die Datei weiter und tippe auf **Beenden**.

Die Diagnose ist anfangs aus. Nur auf der Worker-Adresse sendet das Spiel die Einträge bei laufender Diagnose an den Diagnosedienst von TrueGames.

## Lokal starten

1. Öffne ein Terminal im Ordner des Repos.
2. Führe `python3 -m http.server 8000` aus.
3. Öffne `http://localhost:8000` im Browser.

Lokal ist der Service Worker aus, damit du immer die aktuellen Dateien siehst. Mit `http://localhost:8000/?sw=1` schaltest du ihn ein.

ES-Module brauchen einen Webserver. Ein Doppelklick auf `index.html` funktioniert nicht.

## Werkzeuge

| Befehl | Zweck |
| --- | --- |
| `node scripts/tiers.mjs` | Siegquote je Feldzug-Stufe nach 25, 75, 150 und 300 Partien |
| `node scripts/story.mjs` | Siegquote und Runden je Story-Kapitel mit drei Bots |
| `node scripts/daily.mjs` | Siegquote in der Tagesherausforderung über 28 Tage |
| `node scripts/progress.mjs` | Fortschritt eines simulierten Spielers über Hunderte Partien |
| `node scripts/balance.mjs` | Vergleich von Sternkurven |
| `node scripts/sell.mjs` | Prüft, ob sich der Abriss von Türmen ausnutzen lässt |
| `node scripts/promo.mjs` | Erzeugt die Katalogbilder in `promo/` (braucht Playwright) |
| `node scripts/i18n-keys.mjs en` | Fehlende und unbenutzte Übersetzungen |
| `npm install`, dann `npm test` | Tests von Worker, Spielständen und Regeln |
| `npm run e2e` | Browser-Tests mit Touch (braucht Playwright) |
| `node tools/sw-hashes.mjs` | Fingerabdrücke für den Service Worker, nach jeder Änderung an einer ausgelieferten Datei |
| `npm run release:check` | Prüft Version, Fingerabdrücke und Übersetzungen |
| `node tools/sw-hashes.mjs --live https://stack-td.byoernn.workers.dev` | Vergleicht die Live-Adresse mit dem Repo |

## Dokumentation

| Datei | Inhalt |
| --- | --- |
| [CHANGELOG.md](CHANGELOG.md) | Änderungen je Version |
| [docs/README.md](docs/README.md) | Übersicht und offene Punkte |
| [docs/architektur.md](docs/architektur.md) | Technik nach arc42, Worker, Diagnose, Glossar |
| [docs/spiel.md](docs/spiel.md) | Regeln, Karten, KI, Bildschirme, Bedienung |
| [docs/schreibregeln.md](docs/schreibregeln.md) | Schreibregeln der Doku |

## Lizenzen

© 2026 byoernn. Der Code und die eigenen Inhalte stehen unter der [GNU General Public License 3.0](LICENSE). Ausgenommen sind:

- Three.js r170: MIT-Lizenz, siehe `vendor/THREE-LICENSE`.
- Schriften Grenze Gotisch und Alegreya Sans: SIL Open Font License, siehe `fonts/OFL.txt`.
