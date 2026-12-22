# Hinweise für Claude

- Antworte auf Deutsch.
- Doku nach arc42 auf Deutsch. Die Schreibregeln stehen in `docs/schreibregeln.md`. Neue Fachbegriffe kommen zuerst ins Glossar (`docs/architektur.md`, Kapitel 12).
- Architektur: `docs/architektur.md`. Spielregeln, Bildschirme, KI und Inhalte: `docs/spiel.md`. Offene Punkte: `docs/README.md`.
- Committen und pushen nur auf ausdrückliche Anweisung des Inhabers. Geheimnisse nie ins Repo.
- Kein Build-Schritt: Das Spiel läuft direkt aus den Dateien im Repo. Keine Laufzeit-Abhängigkeiten von fremden Servern.
- Sichtbare Texte stehen als deutscher Text in `t('…')`. Jede neue Zeichenkette braucht eine Übersetzung in `js/lang/en.js`. Prüfe mit `node scripts/i18n-keys.mjs en`.
- Werte zum Balancieren stehen in `js/data.js`. Prüfe Änderungen mit `node scripts/tiers.mjs` und `node scripts/balance.mjs`.
- Wenn du Dateien unter `js/` hinzufügst, trage sie in `sw.js` in die Liste `CORE` ein. Erhöhe `VERSION` nur, wenn Dateien wegfallen.
- Diagnose nach TrueGames-Standard (`truegames-core`, `docs/diagnose.md`) in `js/diag.js`. An `diag.log()` nie Namen, Freitext oder Spielstand übergeben. Neue Kernversion: Dateien unter `vendor/truegames-core/` neu kopieren, siehe dortige README.
- Worker: `cloudflare/index-route.js`, `wrangler.toml`, `.assetsignore` (neue Ordner, die nicht ausgeliefert werden, dort eintragen). Tests mit `npm install` und `npm test`. Cloudflare ändert nur der Inhaber.
