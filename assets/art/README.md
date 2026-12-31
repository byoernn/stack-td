# Spielgrafiken – Stack & Siege

Stand: 31.12.2026 · Status: zur Prüfung

Die 32 Originalillustrationen folgen den freigegebenen Diorama-Entwürfen. Die Dateien unter `cards/` entsprechen den IDs in `js/gfx/art.js`. Sternstufen behalten ihre Basiskartenillustration. Die Teamfarbe der tatsächlichen Einheiten bleibt in der 3D-Szene sichtbar.

`surfaces/` enthält 4 Naturtexturen, `plants/` enthält 4 ausgeschnittene Pflanzenbilder mit Alpha-Kanal. Die Bilder sind für die Auslieferung als WebP komprimiert. Sie stammen aus 4 eigens erstellten Bildatlanten. Keine Laufzeit-Anfragen an externe Bildanbieter.

Die Texturen werden geteilt. Neue Kartenbilder lassen sich ohne Änderung der Spielregeln austauschen. Nach jeder Änderung `node tools/sw-hashes.mjs` ausführen.
