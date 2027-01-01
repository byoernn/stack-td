# Stack & Siege – Architektur

Stand: 01.01.2027 · Status: zur Prüfung · Version 1.11.7 · Gliederung: arc42 · Schreibregeln: [schreibregeln.md](schreibregeln.md)

Dieses Dokument beschreibt die Technik von Stack & Siege. Regeln, Bildschirme, KI und Inhalte beschreibt [spiel.md](spiel.md).

## 1. Einführung und Ziele

### Aufgabe

Stack & Siege ist ein Tower-Defense-Kartenspiel im Browser. Es läuft als Webseite auf einem eigenen Cloudflare Worker, als installierbare Progressive Web App (PWA) und in der TrueGames-App. Eine Person spielt allein gegen die KI oder gegen die Horde. Es gibt keine Anmeldung. Der Worker liefert die Dateien aus und leitet nur Diagnose-Einträge weiter.

### Qualitätsziele

| Priorität | Ziel | Bedeutung |
| --- | --- | --- |
| 1 | Läuft überall | Desktop und Handy, Hoch- und Querformat, Browser und WebView der TrueGames-App |
| 2 | Offline und datensparsam | Keine Fremd-Hosts, kein Tracking, keine Werbung, keine Käufe |
| 3 | Flüssig auf schwachen Geräten | Grafikstufe „niedrig“, automatische Umstellung bei niedriger Bildrate |
| 4 | Balanciert | Simulationen ohne Grafik prüfen jede Änderung an den Werten. |
| 5 | Einfach zu ändern | Kein Build-Schritt, Spiellogik getrennt von Grafik |

### Beteiligte

| Rolle | Erwartung |
| --- | --- |
| Inhaber | Entscheidet über Inhalte, Commits und Cloudflare |
| Spielende | Spielen kostenlos im Browser, als PWA oder in der TrueGames-App, auch offline |
| TrueGames-App | Kann die Webseite in einer WebView zeigen und `truegames.progress` lesen |

## 2. Randbedingungen

### Technisch

- Reines HTML, CSS und JavaScript mit ES-Modulen. Kein Build-Schritt, kein npm-Paket zur Laufzeit.
- Three.js r170 liegt im Repo unter `vendor/`. Schriften liegen als Dateien unter `fonts/`.
- Das Spiel darf zur Laufzeit nichts von fremden Servern laden.
- Hosting: Cloudflare Worker `stack-td` im Free-Plan, Adresse `https://stack-td.byoernn.workers.dev`. GitHub Pages ist seit 23.12.2026 abgeschaltet.
- Eine eigene Android-App gibt es seit 23.12.2026 nicht mehr. Auf Android läuft das Spiel im Browser, als PWA oder in der TrueGames-App.

### Organisatorisch

- Repo: `byoernn/stack-td`, öffentlich, Branch `main`.
- Committen und pushen nur auf ausdrückliche Anweisung des Inhabers.

### Konventionen

- Dokumentation nach arc42, Deutsch, Schreibregeln in [schreibregeln.md](schreibregeln.md).
- Kommentare im Code auf Deutsch, Bezeichner auf Englisch.
- Sichtbare Texte stehen als deutscher Text in `t('…')`. Der deutsche Text ist zugleich der Schlüssel für die Übersetzung. Das weicht von der TrueGames-Regel mit Sprachkatalogen ab, siehe Kapitel 9, Entscheidung E4.

## 3. Kontextabgrenzung

```
 Person ── Browser ────────────────► Worker stack-td (Dateien, POST /api/v1/diag) ──Service Binding──► truegames-diag

 TrueGames-App (WebView) ◄── window.TrueGames.postMessage ── Spiel (nur bei laufender Diagnose)
```

| Nachbar | Schnittstelle | Richtung |
| --- | --- | --- |
| Worker `stack-td` | HTTPS, statische Dateien und `POST /api/v1/diag` | liefert das Spiel, nimmt Diagnose-Einträge an |
| `truegames-diag` | Service Binding `DIAG`, Entrypoint `DiagService` | Worker leitet Diagnose-Einträge weiter |
| Browser-Speicher | `localStorage` | Spielstand, Einstellungen |
| TrueGames-App | `localStorage['truegames.progress']`, Format v1 | Spiel schreibt, App liest |
| TrueGames-App, Diagnose | `window.TrueGames.postMessage()` mit OTLP-LogRecords | Spiel sendet, nur wenn die App das Objekt bereitstellt |
| GitHub Actions | Workflows unter `.github/workflows/` | baut und prüft |

Das Spiel sendet nur Diagnose-Einträge an einen Server, und nur bei laufender Diagnose auf der Worker-Adresse. Lokal verlassen die Einträge das Gerät nur, wenn die Person die Datei selbst speichert oder teilt. In der TrueGames-App gehen sie an das Protokoll der App.

## 4. Lösungsstrategie

- Der ganze Spielzustand `G` ist ein reines JSON-Objekt. Die Spiellogik in `js/game.js` kennt keine Grafik. So laufen Simulationen in Node.js ohne Browser.
- Die Grafik in `js/scene.js` liest `G` und die Effekt-Liste `G.fx`. Sie ändert den Spielzustand nicht.
- Die Modelle und Effekte entstehen im Code. Kartenbilder, Oberflächen und Pflanzen liegen als lokale WebP-Dateien unter `assets/art/`. Bei Ladefehlern greift prozeduraler Ersatz.
- Ein Service Worker hält alle Dateien vor. Das Spiel startet aus diesem Cache, auch ohne Netz.

## 5. Bausteinsicht

| Baustein | Datei | Aufgabe |
| --- | --- | --- |
| Diagnose | `js/diag.js` | Diagnose nach TrueGames-Standard mit `createDiag()`, Export, lesbare Zusammenfassung, Messwert `perf.fps` |
| Daten | `js/data.js` | Karten, Könige, Felder, Feldzug-Stufen, Wirtschaft, Sternkurve. Hier wird balanciert. |
| Spiellogik | `js/game.js` | Züge, Wellensimulation, Endlose Belagerung, KI |
| Meta | `js/meta.js` | Gold, Sammlung, Deck, Booster, Schmiede, Freischaltungen |
| Tagesherausforderung | `js/daily.js` | Partie des Tages aus dem Datum, Serie und Bestwert in `Meta.s.daily` |
| Sicherung | `js/backup.js` | Spielstand als Code oder Datei sichern und wiederherstellen |
| Prüfung | `js/clean.js` | Prüft gespeicherte und importierte Werte, bevor das Spiel sie benutzt |
| Laufende Partie | `js/resume.js` | Sichert die Partie nach jeder Aktion, lädt sie für „Schlacht fortsetzen“ |
| Erfolge | `js/achievements.js` | Erfolge, XP, Ränge, Datei `truegames.progress` |
| Story | `js/story.js` | 8 Kapitel mit Einstellungen, Hinweisen und Belohnungen |
| Oberfläche | `js/main.js` | Bildschirme, Eingaben, Spielschleife, Grafikstufe, Zurück-Logik |
| Szene | `js/scene.js` | 3D-Szene, Licht, Nachbearbeitung, Partikel, Kartenbilder |
| Modelle | `js/gfx/models.js`, `js/gfx/textures.js` | 3D-Modelle mit Animation, prozedurale Texturen |
| Landschaft | `js/gfx/landscape.js` | Gelände, Felsränder, Pflanzen, Wasser und Lava je Feld |
| Grafikdateien | `js/gfx/art.js`, `assets/art/` | Lokale WebP-Dateien für Karten, Naturtexturen und Pflanzensilhouetten |
| Ton | `js/audio.js` | Musik und Effekte mit Web Audio |
| Vibration | `js/haptics.js` | Kurze Muster zu Ereignissen aus `G.fx` |
| Update | `js/update.js` | Service Worker anmelden, nach einem Update neu laden |
| Sprachen | `js/i18n.js`, `js/lang/en.js` | Funktion `t()`, englische Übersetzung |
| PWA | `sw.js`, `manifest.webmanifest`, `icons/` | Offline-Betrieb, Installation |
| Kopfzeilen | `_headers` | CSP und weitere Kopfzeilen für alle ausgelieferten Dateien |
| Worker | `cloudflare/index-route.js`, `wrangler.toml`, `.assetsignore` | Cloudflare liefert die Dateien direkt aus dem Repo aus. Der Worker leitet `POST /api/v1/diag` mit `handleDiag()` aus dem Kern an `truegames-diag` weiter und liefert für `/` die Datei `index.html`. |
| Abhängigkeit des Workers | `package.json` | `truegames-core` 0.14.0. Wrangler bündelt daraus nur `handleDiag()`. Das Spiel selbst nutzt die Kopie unter `vendor/`. |
| Worker-Tests | `tests/worker.test.js` | Prüft die Weiterleitung mit nachgebauten Bindings, `npm test` |
| Werkzeuge | `scripts/` | Balancing-Simulationen, Prüfung der Übersetzung |
| Katalogbilder | `promo/de/`, `promo/en/` | Cover mit 1920 × 1080 px und je 5 Screenshots für Handy, Tablet und Desktop. Erzeugt mit `scripts/promo.mjs` und `scripts/promo-klein.py`. |
| Kern-Auszug | `vendor/truegames-core/` | `createDiag()`, `redact()` und `saveFile()` aus `truegames-core` 0.8.1, unverändert kopiert |
| Drittcode | `vendor/`, `fonts/` | Three.js r170 (MIT-Lizenz), Schriften (SIL Open Font License) |

### Funktion für Tests

`window.__stackSiegeBack()` schließt offene Fenster der Reihe nach. Das Ergebnis `false` heißt: Es ist nichts mehr offen. Die Browser-Tests nutzen die Funktion.

## 6. Laufzeitsicht

### Start

1. Der Browser lädt `index.html`, dann `js/main.js`. Als erstes Modul lädt `js/diag.js`. Wenn eine Diagnose läuft, setzt es sie fort.
2. `main.js` liest Sprache, Grafikstufe und Spielstand aus `localStorage`.
3. `scene.js` baut die Szene. `art.js` lädt lokale Kartenbilder. Fehlende Bilder entstehen aus den 3D-Modellen.
4. Der Startbildschirm erscheint. Im Browser registriert sich der Service Worker.

### Update

1. `js/update.js` lässt den Browser `sw.js` beim Start und bei der Rückkehr in die App mit dem Server vergleichen.
2. Ein neuer Service Worker lädt alle Dateien aus `FILES` und prüft jede gegen ihren Fingerabdruck in `HASHES`.
3. Passt eine Datei nach drei Versuchen nicht, bleibt die bisherige Version. Der Browser versucht es später erneut.
4. Passen alle Dateien, ersetzt der neue Cache den alten.
5. `js/update.js` lädt die Seite einmal neu. Während einer Schlacht oder bei einem offenen Fenster wartet es.

### Zug im Feldzug

1. `startTurn()` gibt Glut, zieht Karten, kündigt den Ansturm an und prüft die Belagerungsmüdigkeit.
2. Wenn der Stack aus dem letzten Zug voll geladen ist, löst er jetzt aus.
3. Die Person spielt Karten mit `playCard()`. Die KI wählt Aktionen mit `aiAction()`.
4. `release()` oder `endTurn()` beendet den Zug.
5. Bei einer Welle berechnet `step(G, dt)` Bewegung, Schüsse und Treffer in festen Zeitschritten.
6. Die Szene zeigt die Einträge aus `G.fx` als Effekte.

### Speichern

1. `meta.js` schreibt den Spielstand nach `stacksiege-meta`.
2. Danach schreibt `achievements.js` die Datei `truegames.progress`.
3. Vor jeder Änderung holt `Meta.sync()` den Stand, falls ein anderes Fenster gespeichert hat. Ohne diesen Schritt überschreibt ein altes Fenster den neueren Stand. Die Anzeige folgt bei `storage`, `focus` und beim Zurückkehren.
4. `resume.js` schreibt die laufende Partie nach jeder Aktion und beim Start jeder Welle nach `stacksiege-battle`. Am Ende oder beim Verlassen der Partie löscht das Spiel den Eintrag.

## 7. Verteilungssicht

| Ziel | Weg | Auslöser |
| --- | --- | --- |
| Worker `stack-td` | Cloudflare Workers Builds: Abhängigkeiten installieren, dann `npx wrangler deploy`. Static Assets aus dem Repo, ohne `.assetsignore`-Einträge. Vorher laufen die Tests (`[build]` in `wrangler.toml`). Schlägt einer fehl, bleibt die bisherige Version live. | Push auf `main` (verbunden seit 23.12.2026, eigenes Build-Token „stack-td build token“) |
| GitHub Actions | `test.yml`: Tests bei jedem Push. `release.yml`: legt Tag und Release an, Text aus `CHANGELOG.md`. | Release: Push auf `main` mit neuer `version.txt` |
| TrueGames-App | Katalog-Eintrag `promo/catalog.json` mit der Worker-Adresse | Pflege im Katalog `truegames-catalog` |

### Worker einrichten

Stand 23.12.2026: Der Worker läuft und ist mit dem Repo verbunden. Die Schritte gelten für eine neue Einrichtung.

Achtung: Cloudflare ändern nur der Inhaber oder eine Session mit seiner ausdrücklichen Freigabe. Wenn `truegames-diag` die Spiel-ID `stack-td` nicht in `SERVICES` hat, lehnt der Sammeldienst alle Einträge ab. Das Spiel läuft trotzdem.

1. Öffne das Cloudflare-Dashboard → Workers & Pages → Create → Import a repository.
2. Wähle `byoernn/stack-td`. Projektname: `stack-td`.
3. Lass Build command und Root directory leer. Deploy command: `npx wrangler deploy`. Workers Builds installiert `package.json` selbst.
4. Starte den ersten Deploy. Danach läuft das Spiel unter `https://stack-td.byoernn.workers.dev`.
5. Kann: Lege im Worker das Secret `TG_SALT` an, ein Zufallswert ab 32 Zeichen. Es salzt den Hash der IP-Adresse für die Ratenbegrenzung.

Zum Prüfen sende `POST /api/v1/diag` mit `content-type: application/json`. Ohne Binding antwortet der Worker mit `404 diag_disabled`.

## 8. Querschnittliche Konzepte

### Speicherung

Alle Daten liegen im `localStorage` des Geräts:

| Schlüssel | Inhalt |
| --- | --- |
| `stacksiege-meta` | Gold, Sammlung, Deck, Freischaltungen, Statistik |
| `stacksiege-progress` | Fortschritt der Story |
| `stacksiege-records` | Rekorde der Endlosen Belagerung je Feld |
| `stacksiege-battle` | Laufende Partie: Format `v = 1`, Spielzustand, Nummer des Hinweises. Fällt beim Ende oder beim Verlassen der Partie weg. |
| `stacksiege-lang` | Sprache |
| `stacksiege-sound` | Ton |
| `stacksiege-quality` | Grafikstufe |
| `stacksiege-vibrate` | Vibration an oder aus. Nicht Teil der Sicherung, siehe E14. |
| `truegames.progress` | Fortschritt für den TrueGames-Katalog, Format v1 |

### Prüfung gespeicherter Werte

- `js/clean.js` prüft jedes Feld beim Start und beim Laden einer Sicherung.
- Falsche Felder fallen einzeln auf den Standard zurück. Der übrige Spielstand bleibt.
- Unbekannte Karten entfernt die Prüfung aus dem Deck. In der Sammlung bleiben sie unsichtbar erhalten.
- Eine laufende Partie mit falschen Feldern verwirft das Spiel.

### Schutz vor fremdem Code

- `_headers` setzt eine CSP. Der Browser führt nur Skripte aus dem Repo und die Importmap aus.
- Die CSP enthält die Prüfsumme der Importmap. Wenn du die Importmap in `index.html` änderst, erneuere die Prüfsumme. `npm test` meldet eine Abweichung.
- `style-src` erlaubt `'unsafe-inline'`, weil die Oberfläche CSS-Variablen in `style`-Attributen setzt.

### Zurück-Taste

`createNavigation()` aus `truegames-core` (Kern, Kapitel 8.12) legt Fenster und Schlacht als Stapel über den Startbildschirm. „Zurück“ schließt das oberste Fenster. In der Schlacht öffnet es die Regeln mit „Partie verlassen“. Test: `npm run e2e`.

### Karten ausspielen und zurücknehmen

- `main.js` merkt sich vor jeder Karte den Spielzustand als JSON. „Zurücknehmen“ stellt ihn wieder her. Zugende, Auslösen und Neuladen leeren die Liste.
- Das Zurücknehmen verrät nichts, weil eine gespielte Karte weder Karten zieht noch Zufall nutzt. Wenn eine neue Karte das ändert, muss sie die Liste leeren.
- In der Pause ruft die Hauptschleife weder `Game.step()` noch die KI auf. Die Szene erhält `dt = 0` und steht still.

### Sicherung des Spielstands

- Kriegskammer → „Spielstand“ sichert alle Schlüssel `stacksiege-…` außer der Diagnose und der laufenden Partie.
- Dateien laufen über `saveFile()` und `openFile()` aus dem Kern. So gehen sie auch in der TrueGames-App. Das Spiel meldet Erfolg erst nach deren Antwort.
- Code: `SS1z.<base64url>.<Prüfsumme>`. `z` heißt komprimiert mit `deflate-raw`, `p` heißt unkomprimiert, wenn der Browser `CompressionStream` nicht kennt.
- Die Prüfsumme (FNV-1a, 32 Bit) erkennt Tippfehler und abgeschnittene Codes. Zeilenumbrüche im Code sind erlaubt.
- Datei: JSON mit `app = "stack-td"`, `v = 1`, Zeitpunkt und den Einträgen.
- Vor dem Laden zeigt das Spiel Gold, Karten, Story und Erfolge der Sicherung und fragt nach. Danach lädt die Seite neu.

### Sprachen

- Deutsch und Englisch. Die Sprache folgt dem Browser, sonst Deutsch.
- `t('Deutscher Text')` liefert die Übersetzung aus `js/lang/en.js`.
- Für eine neue Sprache legst du eine Tabelle nach dem Muster `js/lang/en.js` an und trägst sie in `js/i18n.js` ein.

### Grafikstufen

| Stufe | Bloom | Pixeldichte | Kantenglättung | Schattenkarte | Wetterpunkte |
| --- | --- | --- | --- | --- | --- |
| „hoch“ | ja | bis 2 | 4-fach | 2048 px | 210 |
| „mittel“ | nein | bis 1,75, dann 1,5 und 1,25 | 4-fach, bei 1,25 2-fach | 1536 px | 100 |
| „niedrig“ | nein | 1 | nein | 1024 px | 100 |

- Auf Touch-Geräten und unter 820 px Breite startet das Spiel mit „mittel“, sonst mit „hoch“.
- `js/autoquality.js` misst die Bildzeit über je 4 s. Das langsamste Zehntel der Bilder zählt nicht.
- Auf „mittel“ sinkt die Pixeldichte einen Schritt, wenn die Bildzeit über 22 ms liegt (unter 45 Bildern pro Sekunde). Wird sie dadurch nicht um 7 % kürzer, kommt der Schritt zurück und die Suche endet.
- Über 37 ms (unter 27 Bildern pro Sekunde) geht „hoch“ auf „mittel“, „mittel“ auf den letzten Schritt und danach auf „niedrig“. Das Spiel merkt sich nur „niedrig“.
- Eine Stufe, die die Person gewählt hat, bleibt. Auf „mittel“ passt sich dann nur die Pixeldichte an.
- Wenn die GPU keine Halbfloat-Puffer kann, rendert die Nachbearbeitung mit 8 Bit und ohne Bloom.

### Grafikspeicher und Modelle

- `landscape.js` formt die nicht bespielbaren Ränder und erzeugt Details mit einem festen Zufallsstartwert.
- Der Abstand zu Wegen und Sockeln hält die Eingabefläche frei.
- Dekorationen teilen Geometrien und Materialien in instanzierten Gruppen. Die Spiellogik bleibt unverändert.
- Die Kartenbilder sind eigene Fantasy-Illustrationen. Fehlende Bilder entstehen aus gerenderten Modellen und gezeichneten Hintergründen.
- Pflanzen bestehen aus 3 gekreuzten texturierten Ebenen je Instanz. Felsen besitzen eigene Geometrien und Oberflächentexturen.
- 4 Naturtexturen und 4 Pflanzenbilder werden gemeinsam genutzt. Die 32 Kartenbilder benötigen keinen zusätzlichen WebGL-Kontext im Normalfall.
- Die tatsächliche Bildrate der neuen Landschaft muss noch auf dem HMD Skyline geprüft werden.

- `js/gfx/models.js` baut jedes Modell einmal als Vorlage. Figuren, Türme und Burgen auf dem Feld sind Kopien mit geteilten Geometrien und Materialien (`userData.shared`).
- `compact()` fasst unbewegte Teile mit gleichem Material zusammen. Das spart Zeichenaufrufe.
- `free()` gibt beim Neuaufbau und beim Entfernen alles frei, was nicht geteilt ist. Eigene Geometrien und Materialien darfst du nicht als geteilt markieren.
- `Scene3D.frame()` wählt Abstand und Neigung der Kamera. Der freie Bereich kommt aus `scene.freeRect()` in `js/main.js`.

### Fehler und Diagnose

Die Diagnose folgt dem TrueGames-Standard in `truegames-core`, Datei `docs/diagnose.md`.

- Die Diagnose ist standardmäßig aus. Die Person schaltet sie unter Regeln → „Diagnose“ ein, oder mit `?diag=1` in der Adresse.
- Beim Einschalten entsteht eine Lauf-ID mit 10 Zeichen. Solange die Diagnose läuft, zeigt das Spiel oben das Band „Diagnose aktiv · Lauf-ID“ mit „Datei speichern“ und „Beenden“.
- Nach 24 h schaltet sich die Diagnose selbst aus. „Beenden“ löscht die Einträge.
- Die Einträge liegen als OTLP-LogRecords in `localStorage['truegames.diag.v1']`, höchstens 400 KB.
- Erfasst werden: Fehler, abgelehnte Promises, `console.error`, `console.warn`, Ladezeiten, alle 5 s die Bildrate, die Rechenzeit und die Zeit des Grafikchips je Bild mit Bereich, Leinwandgröße und Zahl der laufenden Effekte, Gerät und Grafikchip beim Start, Grafikstufe, Start und Ende jeder Partie.
- `redact()` aus dem Kern schwärzt jeden Eintrag. Das Spiel übergibt an `diag.log()` keine Namen, keinen Freitext und keinen Spielstand.
- `service.name` ist `stack-td`. `service.version` steht in `js/diag.js` (`VERSION`).

Export:

| Umgebung | Weg |
| --- | --- |
| Browser | Download der Datei `truegames-diag-stack-td-<Lauf-ID>.json` |
| TrueGames-App, Version 1 | `createDiag()` übergibt die Einträge an `window.TrueGames`. |
| TrueGames-App ab Version 2 | `saveFile()` übergibt die Datei an die App. |

Versand:

- Wenn die Seite auf `*.workers.dev` läuft, sendet `createDiag()` alle 10 s an `/api/v1/diag`. Der Worker setzt `service.name` auf `stack-td` und leitet an `truegames-diag` weiter.
- Lokal sendet das Spiel nichts. Es gibt dort nur den Export.
- Der Datenschutztext in der Diagnose passt sich an: Auf der Worker-Adresse nennt er den Versand und die Frist von höchstens 7 Tagen bei Cloudflare.

### Datenschutz

Das Spiel hat kein Tracking, keine Werbung, keine Käufe und keine Anmeldung. Es lädt nichts von fremden Servern.

## 9. Architekturentscheidungen

| Nr. | Datum | Entscheidung | Begründung | Verworfen |
| --- | --- | --- | --- | --- |
| E1 | 12.2026 | Kein Build-Schritt, ES-Module direkt im Browser | Cloudflare liefert das Repo unverändert aus. Änderungen brauchen kein Werkzeug. | Vite, Webpack |
| E2 | 12.2026 | Three.js im Repo statt von einem CDN | Offline-Betrieb, keine Fremd-Hosts | CDN |
| E3 | 12.2026 | Spielzustand als reines JSON, Logik ohne Grafik | Simulationen in Node.js, einfache Tests | Logik in Szene-Objekten |
| E4 | 12.2026 | Deutscher Text als Übersetzungsschlüssel in `t()` | Code bleibt lesbar. Ein Skript findet fehlende Einträge. | Sprachkataloge `de.json`, `en.json` |
| E5 | 12.2026 | Deck bleibt bei 30 Karten, keine Reserve | Simulation: Decks mit 45, 60 und 90 Karten waren in allen Phasen schwächer. | größere Decks, Reserve-Stapel |
| E6 | 12.2026 | Android als WebView-Hülle mit WebViewAssetLoader (abgelöst durch E13) | Ein Code für Web und App, keine Berechtigungen | Capacitor, Cordova, TWA |
| E7 | 21.12.2026 | Rollendes Release `android-latest` statt Tag-Releases (abgelöst durch E13) | Feste Download-Adresse für Tests | nur Tags |
| E8 | 21.12.2026 | 8-Bit-Nachbearbeitung, wenn Halbfloat-Puffer fehlen | Im Emulator blieb das 3D-Feld schwarz. | Nachbearbeitung abschalten |
| E9 | 22.12.2026 | Diagnose nach TrueGames-Standard | Gemeinsames Format für alle Spiele | Eigener Diagnosebericht |
| E11 | 22.12.2026 | Eigener Worker `stack-td` auf workers.dev. GitHub Pages abgeschaltet am 23.12.2026. | Der TrueGames-Katalog verlangt eine eigene Origin je Spiel. Unter `byoernn.github.io` teilen sich alle Spiele den Speicher. Der Worker leitet die Diagnose weiter. | Nur GitHub Pages |
| E12 | 22.12.2026 | Static Assets direkt aus dem Repo, `html_handling = "none"` | Kein Build-Schritt. `index.html` ohne Weiterleitung, damit der Service Worker offline startet. | Build nach `dist/` |
| E10 | 22.12.2026 | Kern-Module als Kopie unter `vendor/truegames-core/` | Kein Build-Schritt, keine Fremd-Hosts | npm-Paket, Laden von GitHub |
| E13 | 23.12.2026 | Keine eigene Android-App. Ordner `android/`, Workflows und Release `android-latest` entfernt. | Die Web-App läuft als PWA und in der TrueGames-App. Eine zweite App doppelt Bau, Signierung und Tests. | Eigene App neben TrueGames |
| E14 | 23.12.2026 | Nur eine laufende Partie sichern, nicht in der Sicherung des Spielstands | Ältere Fassungen lehnen Sicherungen mit unbekannten Schlüsseln ab. | Mehrere Partien, Teil der Sicherung |
| E17 | 28.12.2026 | Pixeldichte auf „mittel“ in Schritten senken | Ein Adreno 710 lief mit 31 Bildern pro Sekunde, die Automatik griff erst unter 27. Der Sprung auf „niedrig“ kostet sichtbar Schärfe. Der Gewinn auf dem Gerät ist noch nicht gemessen. | Grenze für „niedrig“ anheben |
| E16 | 28.12.2026 | Abriss gibt die Hälfte der verbauten Glut zurück, ohne Aufschlag für Sterne | Ein Fehlbau war endgültig. Simulation: Mit 25, 34 und 50 % ändern sich die Siegquoten der Bots nicht messbar. | Volle Rückgabe, Karte zurück auf die Hand |
| E15 | 28.12.2026 | Service Worker liefert zuerst aus dem Cache, Dateien mit Fingerabdruck, Version im Cache-Namen | Bei hängendem Netz startete das Spiel nicht. Nach einem Deploy konnten sich alte und neue Dateien mischen. | Zuerst das Netz, mit oder ohne Zeitgrenze |

## 10. Qualitätsanforderungen

| Szenario | Prüfung |
| --- | --- |
| Eine Wertänderung macht keine Feldzug-Stufe unspielbar. | `node scripts/tiers.mjs` misst die Siegquote je Feldzug-Stufe. `node scripts/progress.mjs` simuliert den Fortschritt über Hunderte Partien. `node scripts/daily.mjs` misst die Tagesherausforderung. |
| Die Story-Kapitel 2 und 4 enden meist innerhalb von 10 Runden durch einen Angriff. | `node scripts/story.mjs` misst Siegquote und Runden je Kapitel mit drei Bots. |
| Lange Duelle werden schrittweise gefährlicher. Partien aus älteren Versionen laufen weiter. | `npm test` (`tests/duel.test.js`) |
| Der Startknopf ist auf jedem Handy ohne Scrollen sichtbar. | `npm run e2e` (`tests/start.mjs`), auch mit `SIZE=360x640` und `SIZE=844x390` |
| Der Grafikspeicher wächst nicht mit der Zahl der Partien. Jede Grafikstufe zeichnet ein Bild. | `npm run e2e` (`tests/gfx.mjs`) |
| Die Story-Kapitel 6 bis 8 werden schrittweise schwerer. | `node scripts/story.mjs`: Bots gewinnen rund 85, 77 und 69 % |
| Jede sichtbare Zeichenkette hat eine Übersetzung. | `node scripts/i18n-keys.mjs en` meldet fehlende und unbenutzte Einträge. |
| Der Worker leitet Diagnose-Einträge mit der Spiel-ID `stack-td` weiter und lehnt alles andere ab. | `npm test` |
| Falsche oder alte Spielstände verhindern den Start nicht. Jede laufende Partie lässt sich fortsetzen. | `npm test` (`tests/save.test.js`) |
| Die CSP passt zu `index.html`, die Dateiliste und die Fingerabdrücke des Service Workers stimmen, die Version ist überall gleich. | `npm test` (`tests/headers.test.js`) |
| Jede Karte ist auf dem Handy lesbar, bevor sie ausgespielt wird. Die Kartenansicht verdeckt keinen eigenen Sockel. | `npm run e2e` (`tests/cards.mjs`), auch mit `SIZE=360x640` und `SIZE=844x390` |
| Zwei offene Fenster überschreiben sich keinen Spielstand. | `tests/meta.test.js`, `npm run e2e` (`tests/windows.mjs`) |
| Das Spiel startet ohne Netz und bei hängendem Netz. Updates kommen von selbst an und stören keine Schlacht. | `npm run e2e` (`tests/offline.mjs`) |
| Karten, Türme, Stack, Wellen, Booster und Schmiede folgen den Regeln. Jede Partie der KI endet. | `npm test` (`tests/game.test.js`, `tests/meta.test.js`) |
| Leuchten und Lernhinweise zeichnen die Oberfläche nicht in jedem Bild neu. | `npm run e2e` (`tests/paint.mjs`): weniger als 0,2 Zeichenaufträge je Bild |
| Der Abriss von Türmen bringt keinen Vorteil beim Angriff. | `node scripts/sell.mjs`: höchstens 5 Punkte mehr Siege |
| Ein Neuling schafft Kapitel 1 mit Touch. | `npm run e2e` (`tests/story1.mjs`), auch mit `SIZE=360x640` und `SIZE=844x390` |
| Die Diagnose ist anfangs aus und erzeugt gültige OTLP-Dateien. | Browser-Test mit Playwright: Ein- und Ausschalten, Export, Versand auf der Worker-Adresse |
| Das Spiel läuft lokal ohne Server-Werkzeuge. | `python3 -m http.server 8000`, dann `http://localhost:8000` öffnen |

Ergebnis der Balancing-Simulation mit dem Bot. Der Bot spielt schwächer als ein Mensch.

| nach Partien | Ø Sterne im Deck | Albtraum | Blutmond | Schattenkönig | Weltenende |
| --- | --- | --- | --- | --- | --- |
| 25 | 2,3 | 42 % | 26 % | 8 % | 2 % |
| 75 | 2,7 | 46 % | 24 % | 11 % | 4 % |
| 150 | 3,0 | 66 % | 59 % | 36 % | 11 % |
| 300 | 3,2 | 79 % | 71 % | 36 % | 9 % |

## 11. Risiken und technische Schulden

| Risiko | Folge | Gegenmaßnahme |
| --- | --- | --- |
| Schwache oder ungewöhnliche GPUs | 3D-Feld schwarz oder langsam | 8-Bit-Rückfall, automatische Grafikstufe, Diagnose. Auf einem HMD Skyline (Adreno 710) ist das Feld im Browser und in der TrueGames-App sichtbar. In der App läuft die Partie dort nur mit etwa 20 Bildern pro Sekunde (O11). |
| `localStorage` wird gelöscht | Spielstand weg | Kriegskammer → „Spielstand“: als Code oder Datei sichern |
| `truegames-diag` kennt `stack-td` nicht mehr | Sammeldienst lehnt die Einträge ab. | `stack-td` muss in `SERVICES` von `truegames-diag` stehen (Stand 23.12.2026: eingetragen). |
| Wrangler lädt Static Assets aus einer Cloud-Session nicht hoch | Ausrollen von Hand scheitert mit 401. | Ausrollen nur über Workers Builds. Der Proxy ersetzt den Upload-Schlüssel durch den API-Schlüssel. |
| Browser-Tests mit Software-Grafik sind sehr langsam (2 bis 3 Bilder pro Sekunde) | Partien laufen im Test nicht bis zum Ende. | Test auf echten Geräten mit Diagnose |

## 12. Glossar

| Begriff | Bedeutung |
| --- | --- |
| Ansturm | Zuschlag auf Leben und Angriff aller Wellen im Duell. Steigt ab einer festen Runde jede Runde. |
| Auslösen | Der Stack startet als Welle. Beendet den Zug. |
| Belagerungsmüdigkeit | Ab Runde 25 verlieren beide Burgen in jedem Zug Leben. |
| Booster | Pack „Kriegsbeute“ mit 5 Karten für 100 Gold |
| Burg | Ziel der Wellen. Wenn ihre Leben 0 erreichen, ist die Partie verloren. |
| CSP | Content Security Policy. Kopfzeile, die festlegt, welche Skripte und Quellen der Browser zulässt. |
| Deck | Die 30 Karten, aus denen eine Person in der Partie zieht |
| Diagnose | Freiwilliges Aufzeichnen technischer Einträge zur Fehlersuche, nach TrueGames-Standard |
| Endlose Belagerung | Spielmodus: Die Person hält Welle für Welle gegen die Horde. |
| Feld | Spielbrett mit Sockeln, Wegen und 2 Burgen, zum Beispiel Kristall |
| Feldzug | Spielmodus: Duell gegen die KI in 7 Feldzug-Stufen |
| Feldzug-Stufe | Schwierigkeit der KI, von Knappe bis Weltenende |
| Garnison | Monster im Stack in der Endlosen Belagerung. Sie blocken Feinde an der Burg. |
| Glut | Energie, mit der eine Person Karten bezahlt |
| Grafikstufe | Einstellung „hoch“, „mittel“ oder „niedrig“ für Effekte und Auflösung |
| Halbfloat-Puffer | Grafikspeicher mit 16-Bit-Gleitkommawerten für die Nachbearbeitung |
| Horde | Die feindlichen Monster der Endlosen Belagerung |
| Importmap | Tabelle in `index.html`, die Modulnamen wie `three` Dateien zuordnet |
| Kartenansicht | Große Darstellung einer Karte mit Werten und Text |
| KI | Der Computergegner im Feldzug |
| Königskarte | Karte, die im voll geladenen Stack den Spezialangriff des Königs auslöst |
| Kriegskammer | Bildschirm für Sammlung, Deck, Booster, Schmiede und Erfolge |
| Lauf-ID | Zufällige Kennung aus 10 Zeichen für einen Diagnoselauf (`truegames.run`) |
| LogRecord | Ein Diagnose-Eintrag nach dem Datenmodell von OpenTelemetry |
| Meisterdeck | Deck der KI auf den Meisterstufen mit den neueren Karten |
| Meisterstufe | Feldzug-Stufe Blutmond, Schattenkönig oder Weltenende |
| Nachbearbeitung | Effekte nach dem Rendern, zum Beispiel Bloom |
| OTLP-JSON | JSON-Form des OpenTelemetry-Protokolls. Format der Diagnose-Datei. |
| Partie | Ein Spiel von Anfang bis Sieg oder Niederlage |
| PWA | Progressive Web App. Webseite, die sich installieren lässt und offline läuft. |
| Rang | Titel aus den XP, von Rekrut bis Legende der Grenze. |
| Rekrut | Schwache Monsterkarte, die freie Plätze im Deck füllt |
| Runde | Ein Zug der Person und ein Zug der KI |
| Schmiede | Macht aus 5 gleichen Karten 1 Karte mit 1 Stern mehr. |
| Serie | Anzahl der Tage in Folge mit einem Sieg in der Tagesherausforderung |
| Service Binding | Direkte Verbindung zwischen 2 Workern in Cloudflare, ohne öffentliches Netz |
| Service Worker | Skript des Browsers, das Dateien für den Offline-Betrieb vorhält |
| Sockel | Feld, auf das eine Person einen Turm baut |
| Sonderregel | Regel, die eine Tagesherausforderung ändert, zum Beispiel „Kurzer Stack“ |
| Stack | Ablage für Monster, Zauber und Königskarte, höchstens 7 Karten |
| Stern | Seltenheit einer Karte von ★ bis ★★★★★. Mehr Sterne heißt stärker und teurer. |
| Tagesherausforderung | Spielmodus: Ein Duell pro Tag, für alle gleich |
| Turmstufe | Ausbau eines Turms von 1 bis 5 durch Stapeln gleicher Türme |
| Voll geladen | Zustand des Stacks, wenn ein Zug mit 7 Karten im Stack endet |
| WebView | Baustein, der Webseiten in einer App zeigt, zum Beispiel in der TrueGames-App |
| Welle | Monster, die zur gegnerischen Burg laufen |
| Worker | Programm in Cloudflare Workers. Hier: `stack-td`, liefert das Spiel aus und leitet die Diagnose weiter. |
| Workers Builds | Dienst von Cloudflare, der einen Worker bei jedem Push aus dem Repo baut und ausrollt |
| XP | Erfahrungspunkte: 1 je verdientem Gold, 100 je Erfolg |
| Zug | Abschnitt, in dem eine Person Karten spielt |

### Diorama-GLB

`assets/models/` enthält 22 lokale glTF-2.0-Modelle, einen gemeinsamen Materialatlas sowie einen 512²-Atlas für Vordergrundvegetation. `js/gfx/diorama-glb.js` lädt sie vor dem ersten Feldaufbau mit Zeitgrenze und Ersatzmodellen. Ein skinned Mesh je Figur (max. 11 hierarchische Bones, geteilte Geometrie/Textur; weiche Gelenkgewichte für Haut/Flügel, starre Waffen und Panzerplatten), zweiteiliger Turm je Entwicklungsstufe (35 Modellvarianten in 7 GLB-Dateien, nur die aktive Stufe in der Szene) und modulare Schadensstufen für Burgen. Vordergrundbäume (Eiche, Fichte, Schneefichte) werden als instanzierte, texturierte GLB-Körper gezeichnet; die fernen Wälder bleiben gekreuzte Pflanzengrafiken. Kristalle und Felsformen nutzen ebenfalls Instanzen. Auf Low werden statische Gebäudeschatten zwischengespeichert und animierte Monsterschatten durch die vorhandenen Teamschimmer ersetzt. Schritt- und Radbewegungen folgen der zurückgelegten Wegstrecke; Knie werden mit einer analytischen Zwei-Bone-IK aus den Modellproportionen angesteuert. Flügelschläge und Schwanzbewegung folgen der Simulationszeit. Individuelle Angriffs- und Fallbewegungen sind zeitparametrisiert. Die Modellquelle liegt in `tools/build-diorama-glb.py`; Spielzustand und Kampfwerte bleiben unabhängig von Grafik-Assets.

Die Landschaftsgeometrie verwendet eine zusammenhängende, neunlagige Felskante mit breiten Rissen und Moos-/Schneekappen. Der Wasser- bzw. Lavaverlauf wird auf einem einzelnen opaken, vertexfarbenen Gitter gezeichnet. Kristall und Zwilling erhalten je ein kleines Mesh für zwei Felssickerbäche mit weich getönten Plungebecken. Wasser und fallende Schaumfäden werden per Textur-Offset entlang der renderseitigen Zeit bewegt; Pause hält die Zeit an. Schneefluss bewegt sich ohne Sickerbäche, Lava bleibt statisch. GLB-Metall- und Schuppenrauheit werden aus der vorhandenen Atlas-Kachel berechnet (keine weiteren Materialsektionen oder Texturabfragen). Die Oberflächen bleiben an den Bauplätzen und Wegen unverändert.

Die Festungs-GLBs besitzen weiterhin sechs getrennte Bauteile (Mauer, Turmkörper, oberes Turmteil, Stumpf, Bergfried, Bergfrieddach). Zinnen, Tore, Wappen und pennantartige Fahnen teilen sich den Architektur-Atlas; die sichtbare unbeschädigte Burg verwendet höchstens 22.000 Dreiecke. Eiche, Fichte und Schneefichte besitzen organische Kronen bzw. radiale Astfächer und einen eigenen 2×2-Atlas. Kristallfacetten sind opak, mit blickwinkelabhängigem Materialglanz statt teurer Transparenz.

Die Oberflächenüberarbeitung nutzt unverändert dieselben Atlasabmessungen und Modellteile. Kalkstein ohne gemalte Fugen auf geometrischen Einzelsteinen, richtungsabhängige UVs der Burgfassaden und der Astfächer sowie schwächere eingebrannte Oberflächenschatten vermeiden doppelte Fugen und Streifen. Stein-/Schieferrauheit wird aus den Atlasfeldern gewählt. Kontaktfarben von Vegetationswurzeln und Geröll sowie erdige Wegränder werden einmal beim Kartenaufbau in vorhandene Terrain-Vertexfarben geschrieben. Sonnen-, Füll- und Umgebungslicht sind je Biom abgestimmt; keine zusätzlichen Lichter, Texturabfragen oder Renderdurchgänge.

Die Terrainprofile in `js/gfx/terrain-profile.js` berechnen zusammenhängende neunlagige Felsabsätze anhand des äußeren Normalenverlaufs und periodischer Kontrolle entlang der Kante. Randmulden bleiben unter der Spielebene; die geschützten Bau- und Wegflächen verwenden unverändert die feste Höhe. Drei geschichtete GLB-Felsvarianten werden in bisherigen Instanzbatches an den Felsfuß eingebettet. Wasserfälle werden am tatsächlichen Felsprofil entlanggeführt. Talhänge und weiter entfernte Gipfel teilen eine Höhenfunktion mit der Positionierung der Dekoration; der bestehende Terrainmesh erhält einmal je Karte biomeigene Tiefen-/Hangtönung.
