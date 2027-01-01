# Änderungen

## 1.11.7 – 01.01.2027

- Natürlich geschichtete, zusammenhängende Felskanten mit Vorsprüngen, Einbuchtungen und eingewachsenen 3D-Felsformationen. Drei neu modellierte, kantige GLB-Felsvarianten sowie zwei abgestimmte Schiefer-/Granittexturen.
- Staffelung von Talhängen und Ferngipfeln, unterschiedlich dichte Waldgruppen und atmosphärischer Tiefenverlauf im bestehenden Terrain. Vegetationswurzeln und Wasserfälle folgen der Geländeform. Bauplätze, Bau-/Wegkoordinaten, Kampfwerte und Kartenregeln unverändert. Kein zusätzlicher Renderpass.

## 1.11.6 – 01.01.2027

- Feinere Kalksteinoberflächen ohne falsche Fugen auf Einzelquadern, abgestufte Mauer-, Schiefer- und Holztexturen im unverändert 1024² großen Materialatlas. Richtungsabhängige UV-Projektion und weniger eingebrannte Abschattung an den Burgteilen.
- Detailliertere Blatt-/Nadelflächen, vollere Fichtenzweige, weichere Lichtbalance je Biom und gemalte Kontaktfarben an Wurzeln, Steinen, Wegen und Klippen. Keine neuen Renderdurchgänge, Texturen oder Dreiecke; Spiellogik unverändert.

## 1.11.5 – 01.01.2027

- Burgen mit geschlossenen Wehrmauern, offenen Zinnentürmen, Torbögen, Fallgittern, Wappen und Fackeln. Dieselben getrennten Schadensbauteile mit weniger Dreiecken pro Burg.
- Feinere, verzweigte Eichen- und Fichtenkronen, echte Schneefichten und ein eigener 512²-Laubatlas für die instanzierten Vordergrundbäume. Kristalle mit gefasten Facetten, dunklen Wurzeln und Blickwinkelglanz.
- Wasser und Wasserfälle bewegen sich über Texturkoordinaten, ohne zusätzliche transparente Schicht oder Zeichenaufrufe. Pausieren hält die Animation an. Spielregeln und Positionen unverändert.

## 1.11.4 – 01.01.2027

- Neue lokal gespeicherte vertikale Schiefer-/Granittextur. Natürlichere zusammenhängende Felskanten mit Schichten und Moos-/Schneekappen, Uferbewuchs und dichterer Wald auf den Talhängen. Getönte flache Ufer, Felssickerbäche und helleres Wasser in den feuchten Landschaften.
- Überarbeitetes Tageslicht, weichere Materialstruktur und getrennte Metall-/Schuppenoberflächen im vorhandenen GLB-Atlas ohne weitere Modellmaterialien; Spielregeln und Bau-/Wegkoordinaten bleiben unverändert.

## 1.11.3 – 01.01.2027

- Überarbeitete Kreaturenproportionen, Rüstungen, Kristalle, Drachendetails und verzierte Ramme; alle 12 Monster-GLBs aktualisiert.
- Hierarchische Gelenke für Knie, Ellbogen, Köpfe, Flügelspitzen und Drachenschwanz; weiche Vertexgewichte und analytische Bein-IK. Individuelle Angriffsbewegungen. Ein Körpermesh je Kreatur, keine Änderungen an Spielregeln oder Balance.

## 1.11.2 – 01.01.2027

- 35 eigenständige Turm-Entwicklungsstufen mit wachsender Architektur, zusätzlichen Waffen und Kristallen, je zwei sichtbaren Meshes.
- Distanzbasierte Schritt- und Radbewegungen, differenzierte Flügelschläge, Gewichtsverlagerungen und zeitparametrisierte Fall-/Angriffsanimationen. Kampfwerte, Balance und Karten unverändert.

## 1.11.1 – 01.01.2027

- Plastische Eichen, Fichten und Schneefichten aus einem gemeinsamen GLB-Asset; ferne Bäume bleiben günstige Instanzen.
- Felsen mit drei unregelmäßigen Silhouetten, stärkere Flankenreliefs, facettierte Kristallgruppen und kontrastreicheres Licht.
- Kartenwege, Bauplätze und Spielregeln bleiben unverändert.

## 1.11.0 – 31.12.2026

- 21 lokale GLB-Modelle mit eigenem Texturatlas: animierte Figuren, Türme, modular zerstörbare Burgen und Felsen. Zusammenhängende Meshes begrenzen Zeichenaufrufe; Low nutzt statische, zwischengespeicherte Gebäudeschatten und Teamschimmer statt zusätzlicher Monsterschatten.

- 32 neue handgemalt wirkende Kartenbilder für Monster, Türme, Zauber und Könige.
- Felsen mit gebrochenen Schichten und Naturtexturen, dichte Vegetation und Schneefichten.
- Räumlich modellierte Flügel, plastischere Monster, Rüstungen und Materialstruktur.
- Die neuen Grafiken liegen im Offline-Cache. Fehlende Bilder haben prozeduralen Ersatz.

- Die 5 Felder liegen in geformten Landschaften mit Felsen, Vegetation und Wasser, Schnee oder Lava.
- Burgen, Türme und Figuren erhalten neue Details, Materialien und Licht.
- Kartenbilder und Oberfläche erhalten einen gemeinsamen mittelalterlichen Stil.
- Die Spielregeln, Wege, Sockel, Werte und Spielstände bleiben gleich.

## 1.10.4 – 31.12.2026

- Behoben: War das Spiel in zwei Fenstern offen, zum Beispiel in der App und im Browser-Tab, überschrieb das ältere Fenster Gold, Karten und Siege des neueren. Jetzt übernimmt jedes Fenster den neuesten Stand und legt seine Belohnung dazu.

## 1.10.3 – 31.12.2026

- Behoben: Eine neue Version kam oft erst nach dem Zurückkehren aus einer anderen App an. Das Spiel fragt jetzt gleich beim Öffnen danach.

## 1.10.2 – 29.12.2026

- Lernhinweise und der volle Stack leuchten jetzt, ohne das Handy zu bremsen.
- Die Diagnose zeigt, ob Rechenzeit oder Grafik ein Handy bremst.

## 1.10.1 – 28.12.2026

- Auf Handys passt sich die Bildschärfe in kleinen Schritten an, damit das Spiel flüssiger läuft. Hilft das nicht, bleibt das Bild scharf.

## 1.10.0 – 28.12.2026

- Eigene Türme lassen sich abreißen: Tippe den Turm an. Du bekommst die Hälfte seiner Glut zurück und kannst den Abriss bis zum Ende des Zugs zurücknehmen.
- Ein Tipp auf einen eigenen Turm zeigt seine Werte groß.

## 1.9.0 – 28.12.2026

- Das Spiel startet sofort, auch bei schlechtem oder hängendem Netz.
- Neue Versionen kommen von selbst an. Eine laufende Schlacht unterbrechen sie nicht.
- Auf Handys vibriert das Spiel kurz beim Ausspielen, beim Bauen und bei Treffern. Der Schalter liegt neben dem Ton.
- Auf kleinen Handys verdecken die Hinweise in den Story-Kapiteln das Feld nicht mehr.
- Das Fenster „Kriegsrecht“ zeigt die Version.

## 1.8.0 – 28.12.2026

- Das Spielfeld ist schärfer und heller, die Figuren sind deutlicher und bewegen sich lebendiger.
- Burgen zeigen Schaden und stürzen am Ende ein.
- Handkarten verdecken sich nicht mehr. Auf dem Handy liegen seltene Knöpfe in einem Menü.
- Die Kapitel 6 bis 8 werden schrittweise schwerer.
- Behoben: Das Spiel brauchte mit jeder Schlacht mehr Speicher.

## 1.7.0 – 28.12.2026

- Der Startknopf ist immer sichtbar. Neulinge sehen zuerst nur Kapitel 1.
- Ansturm: In langen Duellen werden alle Wellen jede Runde stärker.
- Die Kapitel 2 und 4 enden schneller durch einen Angriff.

## 1.6.0 – 28.12.2026

- Der erste Tipp zeigt eine Karte groß mit Text. Der zweite Tipp oder Ziehen spielt sie aus.
- Karten lassen sich bis zum Ende des Zugs zurücknehmen.
- Neue Pause-Taste.

## 1.5.1 – 28.12.2026

- Technische Pflege ohne sichtbare Änderung.

## 1.5.0 – 26.12.2026

- Eine laufende Schlacht bleibt nach dem Schließen erhalten.
- Die Zurück-Taste schließt Fenster, statt das Spiel zu verlassen.
- Das Spiel prüft geladene Spielstände und ersetzt falsche Werte.

Ältere Versionen stehen im Verlauf des Repos.
