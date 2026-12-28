# Dokumentation

Stand: 28.12.2026 · Status: abgenommen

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
| O1 | Das 3D-Feld auf echten Handys im Browser und in der TrueGames-App prüfen. Im Emulator blieb es schwarz. Der 8-Bit-Rückfall ist eingebaut, aber nicht auf einem Gerät bestätigt. | wartet auf Test des Inhabers |
| O5 | Vorschlag: Sichtbare Texte in Sprachkataloge verschieben, wie es die TrueGames-Schreibregeln verlangen. Heute ist der deutsche Text der Schlüssel (Entscheidung E4). | offen, Inhaber entscheidet |
| O6 | Vibration auf einem echten Handy prüfen, im Browser und in der TrueGames-App. In der App braucht sie vermutlich die Android-Berechtigung `VIBRATE`. iPhones unterstützen sie im Browser nicht. | wartet auf Test des Inhabers |
| O9 | Die neuen Bilder und der Text aus `promo/` stehen noch nicht im Katalog `truegames-catalog`. | offen, eigener Auftrag im Katalog |
| O10 | Das alte Release `android-latest` samt Tag liegt noch auf GitHub, obwohl es laut E13 entfernt ist. Vorschlag: löschen. | offen, Inhaber entscheidet |
