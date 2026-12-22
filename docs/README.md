# Dokumentation

Stand: 22.12.2026 · Status: abgenommen

## Dokumente

| Datei | Inhalt |
| --- | --- |
| [architektur.md](architektur.md) | Technik nach arc42 in 12 Kapiteln, mit Glossar |
| [spiel.md](spiel.md) | Regeln, Modi, Karten, KI, Bildschirme, Bedienung |
| [schreibregeln.md](schreibregeln.md) | Schreibregeln, Verweis auf `truegames-core` |

`docs/betrieb.md` fehlt mit Absicht. Das Spiel hat keinen Server.

## Offene Punkte

| Nr. | Punkt | Status |
| --- | --- | --- |
| O1 | Das 3D-Feld auf echten Android-Geräten prüfen. Im Emulator blieb es schwarz. Der 8-Bit-Rückfall ist eingebaut, aber nicht auf einem Gerät bestätigt. | wartet auf Test des Inhabers |
| O2 | Schlüssel zum Signieren des Release anlegen, siehe [architektur.md](architektur.md), Kapitel 7 | wartet auf Inhaber |
| O3 | In den Pages-Einstellungen „GitHub Actions“ als Quelle wählen. Sonst laufen 2 Deploys pro Push. | wartet auf Inhaber |
| O4 | Vorschlag: Export und Import des Spielstands, damit ein gelöschter Browser-Speicher keinen Fortschritt kostet | offen |
| O5 | Vorschlag: Sichtbare Texte in Sprachkataloge verschieben, wie es die TrueGames-Schreibregeln verlangen. Heute ist der deutsche Text der Schlüssel (Entscheidung E4). | offen, Inhaber entscheidet |
| O6 | Vorschlag: Spiel-ID `stack-td` für Diagnose und TrueGames-Katalog bestätigen | offen, Inhaber entscheidet |
| O7 | Vorschlag: eigener Worker für Stack & Siege, damit die Diagnose an `truegames-diag` sendet. Heute gibt es nur den Datei-Export (Entscheidung E9). | offen, Inhaber entscheidet |
