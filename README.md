# Stack & Siege

**[▶ Jetzt im Browser spielen](https://byoernn.github.io/stack-td/)**: kostenlos, ohne Installation, auf Desktop und Handy.

[![Stack & Siege – Spielszene](docs/screenshot.jpg)](https://byoernn.github.io/stack-td/)

Dark-Fantasy-Tower-Defense trifft Kartenspiel: Baue Türme auf Runensockeln, lade deinen Stack mit Monstern und Zaubern und schick die Welle gegen die feindliche Burg. Oder halte in der endlosen Belagerung so viele Wellen wie möglich.

### Spielmodi

- **Story:** acht Kapitel als Einstieg. Am Anfang gibt es nur Türme, keinen Stack und kein Stapeln. Jedes Kapitel erklärt eine Funktion und schaltet die nächste frei: Stack (3, dann 5, dann 7 Plätze), Zauber und Laden, Türme stapeln (Stufe 3, später 5), Königskarte, Booster, Deckbau und Schmiede. Wer schon spielen kann, überspringt die Story.
- **Feldzug:** Duell gegen die KI in vier Stufen (Knappe, Ritter, Kriegsherr, Albtraum). Danach folgen drei **Meisterstufen** (Blutmond, Schattenkönig, Weltenende), deren KI mit mythischen und legendären Karten spielt; jede erscheint, sobald die vorige besiegt ist
- **Endlose Belagerung:** klassisches Tower Defense; Welle für Welle wird die Horde stärker, alle fünf Wellen kommt ein Kriegsherr, ab Welle 12 marschieren Monster mit Sternen mit

### Sterne, Booster und Schmiede

- Jede Monster- und Turmkarte gibt es in **5 Sternstufen**: ★ Gewöhnlich, ★★ Selten, ★★★ Einzigartig, ★★★★ Mythisch, ★★★★★ Legendär (mit eigenem Namen, z. B. Goblin-Häuptling).
- Stärke je Stufe (Leben, Angriff, Turmschaden): ×1 · ×1,8 · ×3 · ×6,5 · ×15. Am Anfang flach, ab ★★★★ hebt sich eine Karte deutlich ab. Dafür kostet sie mehr Glut (+1, +1, +2, +3).
- Ein Turm übernimmt den höchsten Stern der Karten, die auf ihm gestapelt sind.
- **Schmiede:** 5 gleiche Karten einer Stufe ergeben 1 Karte der nächsten Stufe.
- **Booster „Kriegsbeute“** (100 Gold): 5 Karten, die letzte mindestens ★★. Chancen pro Karte: ★★ 20 %, ★★★ 5 %, ★★★★ 1,2 %, ★★★★★ 0,2 %. Spätestens jedes 10. Pack enthält eine ★★★-Karte. Zauber gibt es nur mit einem Stern.
- **Gold** gibt es für Story-Kapitel, Siege im Feldzug (40 bis 280 je nach Stufe, +100 beim ersten Sieg), als Trostpreis und für gehaltene Wellen der Endlosen Belagerung.
- **Deckbau:** bis zu 30 Karten, so viele gleiche, wie du besitzt. Freie Plätze füllen schwache **Rekruten** auf. „Auto-Deck“ stellt ein Deck zusammen, die Glut-Kurve zeigt die Kostenverteilung.
- Die KI spielt ab der Stufe Ritter mit Sternkarten (Albtraum bis ★★★★, Weltenende mit ★★★★★).

### Balancing

`node scripts/progress.mjs` simuliert Spieler über Hunderte Partien (Gold, Booster, Schmiede, Auto-Deck), `node scripts/tiers.mjs` misst die Siegquote je Stufe zu festen Zeitpunkten. Ergebnis mit dem (gegenüber Menschen schwächeren) Bot:

| nach Partien | Ø Sterne im Deck | Albtraum | Blutmond | Schattenkönig | Weltenende |
|---|---|---|---|---|---|
| 25 | 2,1 | 19 % | 6 % | 3 % | 1 % |
| 75 | 2,6 | 50 % | 34 % | 14 % | 2 % |
| 150 | 2,9 | 62 % | 38 % | 18 % | 3 % |
| 300 | 3,1 | 73 % | 58 % | 38 % | 11 % |

Größere Decks (45, 60, 90 Karten) waren in allen Phasen schwächer als 30, weil der Ablagestapel neu gemischt wird und gute Karten seltener kommen. Das Deck bleibt deshalb bei 30 Karten, eine Reserve ist nicht nötig.

### Als App installieren

Stack & Siege ist eine PWA: Im Browser „App installieren“ (Startbildschirm) bzw. „Zum Home-Bildschirm“ wählen. Danach startet es im Vollbild und läuft auch offline. Alle Dateien, auch Three.js und die Schriften, liegen im Repo; das Spiel lädt nichts von fremden Servern. Hoch- und Querformat, Touch und Geräte mit Notch werden unterstützt.

### Android-App

`android/` enthält eine schlanke Android-Hülle: eine WebView, die das Spiel aus den App-Dateien lädt. Sie braucht keine Berechtigungen (auch kein Internet), läuft komplett offline, im Vollbild, hoch und quer, und die Zurück-Taste schließt zuerst offene Fenster. Die App ist eigenständig und hängt nicht von TrueGames ab.

Gebaut wird automatisch von GitHub Actions (`.github/workflows/android.yml`), sobald sich Spiel- oder App-Dateien ändern, oder von Hand über „Run workflow“. Unter **Actions → Android-App bauen → Artifacts** liegen dann:

- `…-debug.apk` zum direkten Installieren auf dem Handy (Installation aus unbekannten Quellen erlauben),
- `…-release.apk` und `….aab` (das AAB ist das Format für Google Play).

Ohne Schlüssel ist das Release unsigniert. Zum Signieren einmalig einen Schlüssel erzeugen, zum Beispiel mit `keytool -genkeypair -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias stacksiege`, und als Repository-Secrets hinterlegen: `ANDROID_KEYSTORE_BASE64` (Ausgabe von `base64 -w0 release.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Ein Tag wie `v1.0.0` erzeugt zusätzlich ein GitHub-Release mit den Dateien. Lokal geht es mit Android Studio (Ordner `android/` öffnen) oder `gradle assembleDebug` im Ordner `android/`.

**Emulator-Test:** `.github/workflows/android-emulator.yml` startet die Debug-APK in einem Pixel-7-Emulator (Android 14), spielt automatisch, dreht ins Querformat, prüft Zurück-Taste und Neustart und legt Screenshots, `results.json` und logcat im Branch `emulator-results` ab.

**Diagnose:** Regeln (?) → „Diagnose“ zeigt einen Bericht mit Geräte- und Grafikdaten, Bildrate, Fehlern und den letzten Spielereignissen. In der App lässt er sich teilen oder unter „Downloads“ speichern, im Browser herunterladen oder kopieren. Gesendet wird nichts automatisch.

### Sprachen

Deutsch und Englisch. Die Sprache folgt der Browsereinstellung (sonst Deutsch) und lässt sich im Startbildschirm umstellen. Der deutsche Text steht im Code in `t('…')` und ist zugleich der Schlüssel; die Übersetzungen liegen in `js/lang/`. Neue Sprache: Tabelle nach dem Muster von `js/lang/en.js` anlegen und in `js/i18n.js` eintragen. `node scripts/i18n-keys.mjs en` zeigt fehlende Einträge.

### Erfolge und Stufen

23 Erfolge (Story-Kapitel, Feldzug- und Meisterstufen, Booster, Schmiede, Sternkarten, Sammlung, Endlos-Wellen) und 14 Stufen von Rekrut bis Legende der Grenze. XP gibt es für jedes verdiente Gold und 100 je Erfolg. Übersicht in der Kriegskammer unter „Erfolge“.

Nach jedem Speichern schreibt das Spiel zusätzlich `localStorage['truegames.progress']` (Format v1: XP, Stufe, alle Erfolge mit Zeitpunkt, bis zu 10 Kennzahlen, Titel auf Deutsch und Englisch) für den TrueGames-Katalog. Im Browser bleibt der Eintrag ungenutzt. Das Spiel kommt ohne Werbung, Käufe und Tracking aus; Booster gibt es nur für erspieltes Gold.

### Katalogbilder

`promo/de/` und `promo/en/`: Cover (1920×1080) und je fünf Screenshots für Handy (Hochformat), Tablet (Querformat) und Desktop.

### Technik

3D-Diorama mit Three.js, kein Build-Schritt: reine HTML/CSS/JS-Module, läuft direkt auf GitHub Pages. Miniatur-Look in der Dämmerung mit prozeduralen Stein-, Holz- und Ziegeltexturen, Fackellicht, Bloom, Nebel und Glut. Kartenbilder werden beim Start aus den 3D-Modellen gerendert. Musik und Effekte entstehen live mit Web Audio; das Projekt enthält keine Bild- oder Audiodateien außer Icons und Katalogbildern. Schriften: Grenze Gotisch und Alegreya Sans (SIL Open Font License, `fonts/OFL.txt`).

## Regeln des Feldzugs (Kurzfassung)

- **Ziel:** Die gegnerische Burg (30 Leben) auf 0 bringen.
- **Hand:** Start mit 5 Karten, pro Zug 1 Karte ziehen. Energie: 3, dann +1 pro Zug (max. 7).
- **Angriffskarten** (Monster und Zauber) kommen in den **Stack** (max. 7 Karten).
- **Turmkarten** kommen auf die eigene Feldhälfte. Gleicher Turm auf denselben Platz = **Stufe +1** (max. 5). Der Turm übernimmt den höchsten Stern im Stapel.
- **Auslösen:** Jederzeit möglich (beendet den Zug), dann ohne Bonus.
- **Voll geladen:** Endet dein Zug mit 7 Karten im Stack, ist er geladen. Der Gegner hat **einen Zug** zur Verteidigung, danach startet die Welle mit +50 % Leben und Angriff.
- **Stack = Angriff und Verteidigung:** Feindliche Monster, die deine Burg erreichen, kämpfen zuerst gegen die oberste Monsterkarte deines Stacks. Verliert ein geladener Stack eine Karte, ist die Ladung gebrochen.
- **Königskarte:** Liegt sie in einem voll geladenen Stack, feuert der Spezialangriff deines Königs (Aldric: Angriff ×2, Mira: alle Gegnertürme −1 Stufe, Vorn: +6 Skelette).
- Ab Runde 25 verlieren beide Burgen jede Runde Leben (gegen endlose Partien).

## Endlose Belagerung

- Das ganze Feld gehört dir; die Horde marschiert von der oberen Festung zu deiner Burg (30 Leben).
- Jede Runde: 2 Karten ziehen, Glut auffüllen (bis 9), bauen, dann **Welle rufen**. Oben siehst du, was als Nächstes kommt.
- Monster im Stack bilden deine **Garnison** und blocken Feinde an der Burg. Zauber und die Königskarte wirken zu Beginn der Welle als Verteidigung (z. B. Eissturm verlangsamt die Horde, Kriegsschrei stärkt die Türme) und werden verbraucht.
- Ab Welle 5 kommen Schamaninnen, die die Horde heilen, ab Welle 7 Spukgeister, die Schüssen ausweichen, ab Welle 10 gepanzerte Rammböcke und ab Welle 12 Drachenwelpen.
- Welle ohne Verluste gehalten = Bonuskarte. Rekorde werden je Feld im Browser gespeichert.

## Felder

| Feld | Reihen | Wege |
|---|---|---|
| Kristall | 1 · 3 · 5 · 5 · 3 · 1 | ein langer Schlangenpfad |
| Zwillingspfad | 1 · 2 · 1 · 1 · 2 · 1 | zwei Wege, schmales Feld |
| Ödland | 1 · 4 · 4 · 4 · 4 · 1 | zwei Wege, die sich in der Mitte kreuzen |
| Doppelflanke | 1 · 3 · 5 · 5 · 3 · 1 | zwei kurze Außenwege |

Die äußeren „1“-Felder sind die Burgen, alle anderen Felder sind Turmplätze.

## Lokal starten

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

(ES-Module brauchen einen Webserver; `index.html` direkt per Doppelklick geht nicht.)

## Auf GitHub Pages veröffentlichen

1. Neues Repository auf GitHub anlegen und den Code auf `main` pushen.
2. Im Repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Der Workflow `.github/workflows/pages.yml` veröffentlicht bei jedem Push auf `main`. Die Adresse ist dann `https://<benutzer>.github.io/<repo>/`.

## Aufbau

| Datei | Inhalt |
|---|---|
| `js/data.js` | Karten, Könige, Felder, Regelwerte (hier wird balanciert) |
| `js/game.js` | Spiellogik, Wellensimulation, Gegner-KI (ohne Grafik) |
| `js/scene.js` | 3D-Szene, Licht, Nachbearbeitung, Partikel, Kartenbilder |
| `js/gfx/models.js` | Modelle: Türme, Monster (mit Gliedmaßen-Animation), Burgen, Könige, Zauber, Umgebung |
| `js/gfx/textures.js` | Prozedurale Texturen (Stein, Schindeln, Holz, Pflaster, Boden, Runen) |
| `js/audio.js` | Prozeduraler Sound |
| `js/icons.js` | UI-Glyphen und Map-Vorschau |
| `js/meta.js` | Gold, Sammlung, Deck, Booster, Schmiede und Freischaltungen (im localStorage) |
| `js/i18n.js`, `js/lang/` | Mehrsprachigkeit (Deutsch, Englisch) |
| `js/achievements.js` | Erfolge, XP, Stufen und die TrueGames-Fortschrittsdatei |
| `js/story.js` | Die acht Story-Kapitel mit Einstellungen, Hinweisen und Belohnungen |
| `scripts/balance.mjs` | Balance-Simulation ohne Grafik (Sternkurven im Vergleich) |
| `scripts/progress.mjs`, `scripts/tiers.mjs` | Fortschritts-Simulation und Siegquoten je Feldzug-Stufe |
| `android/` | Android-App (WebView-Hülle), gebaut von `.github/workflows/android.yml` |
| `js/main.js` | Oberfläche, Eingaben, Spielschleife |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA: installierbar und offline spielbar |
| `vendor/` | Three.js r170 (MIT-Lizenz, siehe `vendor/THREE-LICENSE`) |
