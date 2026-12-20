# Stack & Siege

Dark-Fantasy-Tower-Defense-Kartenspiel im Browser mit 3D-Diorama (Three.js). Kein Build-Schritt: reine HTML/CSS/JS-Module, läuft direkt auf GitHub Pages.

**Stil:** Miniatur-Diorama in der Dämmerung – prozedurale Stein-, Holz- und Ziegeltexturen, Fackellicht, Bloom, Nebel und Glut. Kartenbilder werden beim Start aus den 3D-Modellen gerendert. Sound (Atmosphäre, Kampftrommeln, Effekte) wird live mit Web Audio erzeugt – es gibt keine Bild- oder Audiodateien.

## Regeln (Kurzfassung)

- **Ziel:** Die gegnerische Burg (30 Leben) auf 0 bringen.
- **Hand:** Start mit 5 Karten, pro Zug 1 Karte ziehen. Energie: 3, dann +1 pro Zug (max. 7).
- **Angriffskarten** (Monster und Zauber) kommen in den **Stack** (max. 7 Karten).
- **Turmkarten** kommen auf die eigene Feldhälfte. Gleicher Turm auf denselben Platz = **Stufe +1** (max. 3).
- **Auslösen:** Jederzeit möglich (beendet den Zug), dann ohne Bonus.
- **Voll geladen:** Endet dein Zug mit 7 Karten im Stack, ist er geladen. Der Gegner hat **einen Zug** zur Verteidigung, danach startet die Welle mit +50 % Leben und Angriff.
- **Stack = Angriff und Verteidigung:** Feindliche Monster, die deine Burg erreichen, kämpfen zuerst gegen die oberste Monsterkarte deines Stacks. Verliert ein geladener Stack eine Karte, ist die Ladung gebrochen.
- **Königskarte:** Liegt sie in einem voll geladenen Stack, feuert der Spezialangriff deines Königs (Aldric: Angriff ×2, Mira: alle Gegnertürme −1 Stufe, Vorn: +6 Skelette).
- Ab Runde 25 verlieren beide Burgen jede Runde Leben (gegen endlose Partien).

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
| `js/main.js` | Oberfläche, Eingaben, Spielschleife |
| `vendor/` | Three.js r170 (MIT-Lizenz, siehe `vendor/THREE-LICENSE`) |
