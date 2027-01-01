# Stack & Siege – eigene Diorama-Meshes

22 binäre glTF-2.0-Dateien: zwölf Figuren, sieben Türme, eine modulare
Burg, drei Gesteinsvarianten und ein Vegetations-GLB mit Eiche, Fichte und Schneefichte. Alle verwenden den einen lokal
mitgelieferten, eigens erstellten 1024²-Albedoatlas atlas.jpg (16 Materialfelder).
Die GPU-Attribute für Normalen, UVs, Farben und Gelenke sind kompakt codiert.
Figuren besitzen einen einzelnen skinned Mesh mit starr gewichteten Drehgelenken für
Spielbewegungen; Türme haben getrennte drehbare Köpfe, Burgen getrennte Dächer,
Stümpfe und Mauerteile. Kein Drittanbieter-Asset, kein externer Laufzeitdienst.

Mesh-Quelle: tools/build-diorama-glb.py (Blender 4.x, offline ausführbar).
Geometrien werden durch eigene Profilmodellierung, Voxel-Sculpting, gekappte
Stein-/Metallformen, UV-Projektion und Vertex-Farben erstellt, nicht aus
fremden Modellen übernommen. Der Atlas bleibt bei Neugenerierung erhalten. Nur die Vegetation neu erzeugen: `blender -b --python tools/build-diorama-glb.py -- --vegetation-only`.
Der spezialisierte Loader unterstützt bewusst nur die vom Skript erzeugte
Teilmenge von glTF 2.0; bei fehlenden Assets greift das frühere Modell.
Die Dateien lassen sich auch mit einem glTF-Importer samt nebenliegendem
atlas.jpg öffnen. Keine dynamischen Downloads fremder Quellen.
