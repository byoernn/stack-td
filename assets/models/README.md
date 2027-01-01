# Stack & Siege – eigene Diorama-Meshes

22 binäre glTF-2.0-Dateien: zwölf Figuren, sieben Türme, eine modulare
Burg, drei Gesteinsvarianten und ein Vegetations-GLB mit Eiche, Fichte und Schneefichte. Die Architektur und Figuren verwenden den mitgelieferten 1024²-Albedoatlas
atlas.jpg (16 Materialfelder); die Vegetation den separaten 512²-Atlas
vegetation.jpg (Rinde, Eiche, Fichte, Schneefichte). Der 4×4-Atlas unterscheidet
real verfugtes Mauerwerk (Feld 8), unverfugten Kalkstein auf Einzelquadern (Feld 9),
Schieferziegel (Feld 11) und Holz (Feld 12). Im Burg-GLB folgen die UVs nun auch
seitlich gedrehten Steinflächen; Foliage-UVs folgen den Kronen und Astfächern.
Die GPU-Attribute für Normalen, UVs, Farben und Gelenke sind kompakt codiert.
Figuren besitzen einen einzelnen skinned Mesh mit starr gewichteten Drehgelenken für
Spielbewegungen; Türme haben getrennte drehbare Köpfe, Burgen getrennte Zinnen-/Dachteile,
Stümpfe und Mauerteile. Kein Drittanbieter-Asset, kein externer Laufzeitdienst.

Mesh-Quelle: tools/build-diorama-glb.py (Blender 4.x, offline ausführbar).
Geometrien werden durch eigene Profilmodellierung, Voxel-Sculpting, gekappte
Stein-/Metallformen, UV-Projektion und Vertex-Farben erstellt, nicht aus
fremden Modellen übernommen. Die Texturatlanten bleiben bei Neugenerierung erhalten. Burg und Vegetation neu erzeugen: `blender -b --python tools/build-diorama-glb.py -- --nature-castle`. Nur die Vegetation: `blender -b --python tools/build-diorama-glb.py -- --vegetation-only`.
Der spezialisierte Loader unterstützt bewusst nur die vom Skript erzeugte
Teilmenge von glTF 2.0; bei fehlenden Assets greift das frühere Modell.
Die Dateien lassen sich auch mit einem glTF-Importer samt nebenliegendem
jeweiligem Atlas öffnen. Keine dynamischen Downloads fremder Quellen.

Die drei Felsvarianten sind geschlossene, aus unregelmäßigen Schichten modellierte kantige Körper mit versetzten Nebenblöcken (396 Dreiecke zusammen). Neu erzeugen: `blender -b --python tools/build-diorama-glb.py -- --rocks-only`. Auf der Landschaft verwenden sie die abgestimmte lokale Felsentextur mit flächenweiser UV-Projektion.
