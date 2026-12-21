# Stack & Siege

**[▶ Jetzt im Browser spielen](https://byoernn.github.io/stack-td/)**: kostenlos, ohne Installation, auf Desktop und Handy.

[![Stack & Siege – Spielszene](docs/screenshot.jpg)](https://byoernn.github.io/stack-td/)

Dark-Fantasy-Tower-Defense trifft Kartenspiel: Baue Türme auf Runensockeln, lade deinen Stack mit Monstern und Zaubern und schick die Welle gegen die feindliche Burg. Oder halte in der endlosen Belagerung so viele Wellen wie möglich.

### Spielmodi

- **Tutorial:** eine geführte erste Schlacht
- **Feldzug:** Duell gegen die KI in vier Stufen (Knappe, Ritter, Kriegsherr, Albtraum); jeder Sieg schaltet die nächste frei
- **Endlose Belagerung:** klassisches Tower Defense; Welle für Welle wird die Horde stärker, alle fünf Wellen kommt ein Kriegsherr

### Sammlung, Booster und Schmiede

- **Gold** gibt es für Siege im Feldzug (40 bis 130 je nach Stufe, +100 beim ersten Sieg), als Trostpreis bei Niederlagen und für jede gehaltene Welle der Endlosen Belagerung.
- **Booster „Kriegsbeute“** (100 Gold): 5 Karten, die letzte mindestens selten. Seltenheiten: Gewöhnlich 72 %, Selten 23 %, Episch 5 %. Spätestens jedes 10. Pack enthält eine epische Karte (Pity). Mit 2 % Glück steckt eine fertige Elite-Karte im Pack.
- **Schmiede:** 5 gleiche Karten verschmelzen zu einer **Elite-Karte**, die allein so stark ist wie alle 5: Elite-Monster haben 5-fache Leben und Angriff in nur einem Stack-Platz, Elite-Türme stehen sofort auf Stufe 5.
- **Deckbau:** 30 Karten aus der eigenen Sammlung, höchstens 4 gleiche und 2 gleiche Elite-Karten. „Auto-Deck“ stellt ein Deck automatisch zusammen.
- Neue Karten gibt es nur aus Boostern: Schamanin (heilt), Rammbock (gepanzert, schwerer Schlag), Giftturm (Schaden über Zeit) und Kettenblitz (lähmt Türme bzw. die Horde).
- Die KI spielt ab der Stufe Kriegsherr selbst mit Elite-Karten.

### Als App installieren

Stack & Siege ist eine PWA: Im Browser „App installieren“ (Startbildschirm) bzw. „Zum Home-Bildschirm“ wählen. Danach startet es im Vollbild und läuft auch offline.

### Technik

3D-Diorama mit Three.js, kein Build-Schritt: reine HTML/CSS/JS-Module, läuft direkt auf GitHub Pages. Miniatur-Look in der Dämmerung mit prozeduralen Stein-, Holz- und Ziegeltexturen, Fackellicht, Bloom, Nebel und Glut. Kartenbilder werden beim Start aus den 3D-Modellen gerendert. Musik und Effekte entstehen live mit Web Audio; das Projekt enthält keine Bild- oder Audiodateien (außer den Screenshots hier).

## Regeln des Feldzugs (Kurzfassung)

- **Ziel:** Die gegnerische Burg (30 Leben) auf 0 bringen.
- **Hand:** Start mit 5 Karten, pro Zug 1 Karte ziehen. Energie: 3, dann +1 pro Zug (max. 7).
- **Angriffskarten** (Monster und Zauber) kommen in den **Stack** (max. 7 Karten).
- **Turmkarten** kommen auf die eigene Feldhälfte. Gleicher Turm auf denselben Platz = **Stufe +1** (max. 5). Elite-Türme stehen sofort auf Stufe 5.
- **Auslösen:** Jederzeit möglich (beendet den Zug), dann ohne Bonus.
- **Voll geladen:** Endet dein Zug mit 7 Karten im Stack, ist er geladen. Der Gegner hat **einen Zug** zur Verteidigung, danach startet die Welle mit +50 % Leben und Angriff.
- **Stack = Angriff und Verteidigung:** Feindliche Monster, die deine Burg erreichen, kämpfen zuerst gegen die oberste Monsterkarte deines Stacks. Verliert ein geladener Stack eine Karte, ist die Ladung gebrochen.
- **Königskarte:** Liegt sie in einem voll geladenen Stack, feuert der Spezialangriff deines Königs (Aldric: Angriff ×2, Mira: alle Gegnertürme −1 Stufe, Vorn: +6 Skelette).
- Ab Runde 25 verlieren beide Burgen jede Runde Leben (gegen endlose Partien).

## Endlose Belagerung

- Das ganze Feld gehört dir; die Horde marschiert von der oberen Festung zu deiner Burg (30 Leben).
- Jede Runde: 2 Karten ziehen, Glut auffüllen (bis 9), bauen, dann **Welle rufen**. Oben siehst du, was als Nächstes kommt.
- Monster im Stack bilden deine **Garnison** und blocken Feinde an der Burg. Zauber und die Königskarte wirken zu Beginn der Welle als Verteidigung (z. B. Eissturm verlangsamt die Horde, Kriegsschrei stärkt die Türme) und werden verbraucht.
- Ab Welle 5 kommen Schamaninnen, die die Horde heilen, ab Welle 10 gepanzerte Rammböcke.
- Welle ohne Verluste gehalten = Bonuskarte. Rekorde werden je Feld im Browser gespeichert.

## Felder

| Feld | Reihen | Wege |
|---|---|---|
| Kristall | 1 · 3 · 5 · 5 · 3 · 1 | ein langer Schlangenpfad |
| Zwillingspfad | 1 · 2 · 1 · 1 · 2 · 1 | zwei Wege, schmales Feld |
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
| `js/meta.js` | Gold, Sammlung, Deck, Booster und Schmiede (im localStorage) |
| `js/main.js` | Oberfläche, Eingaben, Spielschleife |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA: installierbar und offline spielbar |
| `vendor/` | Three.js r170 (MIT-Lizenz, siehe `vendor/THREE-LICENSE`) |
