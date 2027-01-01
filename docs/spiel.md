# Stack & Siege – Spiel

Stand: 01.01.2027 · Status: zur Prüfung · Version 1.11.2 · Schreibregeln: [schreibregeln.md](schreibregeln.md)

Dieses Dokument beschreibt Regeln, Modi, Bildschirme, Bedienung, KI und Inhalte. Die Technik beschreibt [architektur.md](architektur.md). Fachbegriffe stehen dort im Glossar (Kapitel 12). Alle Zahlenwerte stehen im Code in `js/data.js`.

## 1. Idee

Stack & Siege verbindet Tower Defense mit einem Kartenspiel. Die Grafik ist ein 3D-Diorama im Dark-Fantasy-Stil. Du baust Türme auf Runensockeln und sammelst Monster und Zauber im Stack. Dann schickst du die Welle gegen die gegnerische Burg.

## 2. Spielmodi

| Modus | Inhalt | Freischaltung |
| --- | --- | --- |
| Story | 8 Kapitel. Jedes Kapitel erklärt eine Funktion und schaltet die nächste frei. | von Anfang an |
| Feldzug | Duell gegen die KI in 7 Feldzug-Stufen | nach der Story |
| Endlose Belagerung | Klassisches Tower Defense, Welle für Welle | nach der Story |
| Tagesherausforderung | Jeden Tag ein Duell mit festem Deck, festen Königen und einer Sonderregel, gleich für alle | nach der Story |

Wer die Story nicht spielen will, kann sie im Startbildschirm überspringen.

## 3. Regeln im Feldzug

### Ziel

Du gewinnst, wenn die gegnerische Burg 0 Leben hat. Deine Burg hat 30 Leben. Die Burg der KI hat je nach Feldzug-Stufe 24 bis 64 Leben.

### Zug

1. Am Anfang der Partie hast du 5 Karten auf der Hand. Die Hand fasst höchstens 8 Karten.
2. Zu Beginn jedes Zugs ziehst du 1 Karte.
3. Du erhältst Glut: im 1. Zug 3, dann 1 mehr pro Zug, höchstens 7.
4. Du spielst Karten, solange die Glut reicht.
5. Du beendest den Zug oder löst den Stack aus.

Wenn das Deck leer ist, mischt das Spiel den Ablagestapel neu. Das Deck geht nie aus.

### Kartenarten

| Art | Ziel | Wirkung |
| --- | --- | --- |
| Monster | Stack | Läuft in der Welle zur gegnerischen Burg. Verteidigt die eigene Burg. |
| Zauber | Stack | Wirkt beim Auslösen auf die Welle oder auf die Gegnertürme. |
| Turm | eigener Sockel | Schießt auf feindliche Monster in Reichweite. |
| Königskarte | Stack | Im voll geladenen Stack: Spezialangriff deines Königs. |

### Türme stapeln

- Wenn du einen gleichen Turm auf denselben Sockel spielst, steigt die Turmstufe um 1.
- Die höchste Turmstufe ist 5.
- Der Turm übernimmt den höchsten Stern der Karten im Stapel.

### Türme abreißen

- In deinem Zug reißt du einen eigenen Turm ab: Tippe ihn an, dann auf „Abreißen“.
- Du bekommst die Hälfte der Glut-Kosten aller gestapelten Karten zurück, abgerundet. Der Aufschlag für Sterne zählt nicht.
- Die Glut gilt nur in diesem Zug. Der Sockel ist sofort frei.
- Bis zum Zugende oder Auslösen kannst du den Abriss zurücknehmen.
- Der Gegner reißt keine Türme ab.

### Stack und Welle

- Der Stack fasst höchstens 7 Karten.
- Du kannst den Stack jederzeit auslösen. Das beendet den Zug. Die Welle läuft dann ohne Bonus.
- Wenn dein Zug mit 7 Karten im Stack endet, ist der Stack voll geladen.
- Der Gegner hat dann 1 Zug zur Verteidigung. Danach startet die Welle mit +50 % Leben und +50 % Angriff.
- Wenn feindliche Monster deine Burg erreichen, kämpfen sie zuerst gegen die oberste Monsterkarte deines Stacks.
- Wenn ein voll geladener Stack eine Karte verliert, ist die Ladung gebrochen.

### Könige

| König | Spezialangriff | Wirkung |
| --- | --- | --- |
| König Aldric | Schlachtruf | Angriff aller Monster der Welle ×2 |
| Königin Mira | Sternenfall | Alle gegnerischen Türme verlieren 1 Turmstufe. |
| Nekrokönig Vorn | Totenheer | 6 zusätzliche Skelette marschieren mit. |
| Königin Ysolde | Eisenwall | Alle Monster der Welle: +3 Rüstung und 50 % mehr Leben. Eigene Burg +4 Leben. |

### Ansturm

Der Ansturm macht lange Duelle Schritt für Schritt gefährlicher. Er gilt für beide Seiten gleich und erhöht Leben und Angriff jeder Welle.

| Partie | Beginn | Zuschlag je Runde |
| --- | --- | --- |
| Feldzug und Story | Runde 8 | +15 % |
| Story-Kapitel 2 und 4 | Runde 4 | +25 % |
| Tagesherausforderung | Runde 15 | +20 % |

- Das Spiel kündigt den Ansturm an. Danach steht der aktuelle Zuschlag oben neben der Runde.
- In der Endlosen Belagerung gibt es keinen Ansturm. Dort wächst die Horde mit jeder Welle.

### Belagerungsmüdigkeit

Die Belagerungsmüdigkeit ist die Notbremse, wenn trotz Ansturm kein Angriff durchkommt. Ab Runde 25 verlieren beide Burgen zu Beginn jedes Zugs Leben. In Runde 25 ist es 1 Leben, dann 1 mehr pro Runde, höchstens 5. So endet jede Partie.

## 4. Regeln der Endlosen Belagerung

- Das ganze Feld gehört dir. Die Horde marschiert von der oberen Festung zu deiner Burg mit 30 Leben.
- Jede Runde ziehst du 2 Karten. Die Glut steigt bis höchstens 9.
- Du baust und rufst dann die Welle. Oben zeigt das Spiel die nächste Welle.
- Monster im Stack bilden deine Garnison. Die Garnison blockt Feinde an der Burg.
- Zauber und die Königskarte wirken zu Beginn der Welle als Verteidigung. Danach sind sie verbraucht.
- Alle 5 Wellen kommt ein Kriegsherr als Boss.
- Ab Welle 12 haben Monster der Horde Sterne und 1 zusätzliche Rüstung.
- Wenn du eine Welle ohne Verluste hältst, erhältst du eine Bonuskarte.
- Das Spiel speichert den Rekord je Feld.

Neue Monster der Horde:

| ab Welle | Monster |
| --- | --- |
| 1 | Goblin |
| 2 | Ork-Krieger |
| 3 | Fledermaus |
| 4 | Skelettschar |
| 5 | Schamanin |
| 6 | Schwarzer Ritter |
| 7 | Spukgeist |
| 8 | Höhlentroll |
| 10 | Rammbock |
| 12 | Drachenwelpe |
| 16 | Steingolem |

## 4a. Tagesherausforderung

- Das Datum (Ortszeit des Geräts) legt fest: Feld, eigenen König, feindlichen König, Sonderregel, Feldzug-Stufe und Deck. Alle Personen haben am selben Tag dieselbe Partie.
- Deck: 30 Karten (14 Monster, 7 Zauber, 9 Türme), je Grundkarte höchstens 3, etwa jede vierte Karte mit ★★. Die eigene Sammlung zählt nicht. Die KI spielt mit demselben Deck.
- Die Startreihenfolge des Decks ist für alle gleich. Nach dem ersten Mischen des Ablagestapels ist sie zufällig.
- Feldzug-Stufe nach Wochentag: Ritter oder Kriegsherr. Mit „Festung“ oder „Gläserne Krone“ immer Ritter.
- Versuche sind unbegrenzt. Der erste Sieg des Tages bringt 80 Gold, plus 15 Gold je Tag Serie (höchstens +105).
- Serie: Siege an aufeinanderfolgenden Tagen. Ein Tag ohne Sieg beendet sie.
- Bestwert des Tages: wenigste Runden, bei Gleichstand die meisten Leben.
- Prüfskript: `node scripts/daily.mjs` (Siegquote der KI-Testspielerin über 28 Tage, Ziel 30 bis 70 %).

| Sonderregel | Wirkung |
| --- | --- |
| Offene Feldschlacht | keine |
| Kurzer Stack | Beide Stacks fassen 5 Karten. |
| Langer Stack | Beide Stacks fassen 9 Karten. |
| Flache Türme | Türme höchstens Turmstufe 2 |
| Festung | Feindliche Burg mit 25 % mehr Leben |
| Gläserne Krone | Eigene Burg mit 22 Leben |

## 5. Feldzug-Stufen und KI

| Feldzug-Stufe | Burg | Glut | Karten pro Zug | Sternkarten der KI |
| --- | --- | --- | --- | --- |
| Knappe | 24 | −1 | 1 | keine |
| Ritter | 30 | ±0 | 1 | 6 × ★★ |
| Kriegsherr | 36 | +1 | 1,25 | 12 × ★★, 2 × ★★★ |
| Albtraum | 44 | +2 | 1,6 | 10 × ★★★, 4 × ★★★★ |
| Blutmond | 50 | +2 | 1,7 | 23 × ★★★, 4 × ★★★★ |
| Schattenkönig | 56 | +2 | 1,8 | 23 × ★★★, 8 × ★★★★, 1 × ★★★★★ |
| Weltenende | 64 | +3 | 2 | 23 × ★★★, 12 × ★★★★, 3 × ★★★★★ |

„Karten pro Zug“ mit Nachkommastelle heißt: Der Rest ist die Chance auf 1 weitere Karte.

Blutmond, Schattenkönig und Weltenende sind Meisterstufen. Eine Meisterstufe erscheint erst, wenn du die Feldzug-Stufe davor besiegt hast. Die Meisterstufen spielen mit dem Meisterdeck. Das Meisterdeck enthält zusätzlich Spukgeist, Drachenwelpe, Nebelschleier und Balliste.

### Verhalten der KI

Die KI wählt pro Zug Aktionen nach festen Regeln in dieser Reihenfolge. Der Code steht in `aiAction()` in `js/game.js`.

1. Knappe und Ritter beenden den Zug manchmal ohne Aktion (Knappe 35 %, Ritter 8 %).
2. Ab Kriegsherr kontert die KI: Wenn dein Stack geladen ist und sie 2 Monster im Stack hat, löst sie sofort aus.
3. Bei Gefahr oder mit weniger als 2 Türmen baut sie zuerst einen Turm. Sie wählt den Sockel, der den meisten Weg abdeckt.
4. Danach legt sie die Königskarte, dann das teuerste Monster, dann einen Zauber in den Stack.
5. Danach baut sie übrige Türme.
6. Wenn du keine Türme hast, löst sie früh aus.

## 6. Karten

### Monster

| Karte | Glut | Leben | Angriff | Besonderheit |
| --- | --- | --- | --- | --- |
| Goblin | 1 | 6 | 2 | schnell |
| Fledermaus | 1 | 4 | 2 | fliegt |
| Skelettschar | 2 | 3 | 1 | 3 Skelette |
| Ork-Krieger | 2 | 13 | 3 | – |
| Schamanin | 2 | 8 | 1 | heilt Monster in der Nähe |
| Spukgeist | 2 | 9 | 3 | weicht 40 % der Schüsse aus. Flächenschaden trifft immer. |
| Schwarzer Ritter | 3 | 14 | 3 | Rüstung 1 |
| Rammbock | 3 | 18 | 8 | Rüstung 2, langsam |
| Höhlentroll | 4 | 28 | 5 | langsam |
| Drachenwelpe | 4 | 24 | 5 | fliegt |
| Steingolem | 5 | 30 | 5 | sehr langsam, Verlangsamung wirkt nicht |
| Rekrut | 1 | 5 | 1 | füllt fehlende Plätze im Deck auf |

Rüstung zieht von jedem Treffer 1 Schaden pro Punkt ab. Kanonen treffen keine fliegenden Monster.

### Türme

| Karte | Glut | Schaden | Reichweite | Besonderheit |
| --- | --- | --- | --- | --- |
| Bogenturm | 2 | 2 | 1,6 | trifft Boden und Luft |
| Frostturm | 2 | 1 | 1,35 | verlangsamt Ziele um 45 % |
| Giftturm | 2 | 1 | 1,4 | Gift über 3 s, ignoriert Rüstung |
| Kanonenturm | 3 | 4 | 1,45 | Flächenschaden, nur Bodenziele |
| Magierturm | 3 | 4 | 1,5 | ignoriert Rüstung |
| Flammenturm | 2 | 2 | 1,2 | 1,6 Schuss/s, Flächenschaden, nur Bodenziele |
| Balliste | 3 | 5 | 2,1 | doppelter Schaden gegen Ziele mit Rüstung |

Reichweite in Feldern. Jede Turmstufe erhöht Schaden, Reichweite und Schussrate.

### Zauber

| Karte | Glut | Wirkung |
| --- | --- | --- |
| Kriegsschrei | 1 | Alle Monster der Welle: +2 Angriff |
| Eile | 1 | Die Welle läuft 35 % schneller. |
| Nebelschleier | 1 | Gegnertürme: −50 % Reichweite |
| Feuerball | 2 | Stärkster Gegnerturm verliert 1 Turmstufe. |
| Eissturm | 2 | Gegnertürme feuern halb so schnell. |
| Schutzrune | 2 | Alle Monster der Welle: +40 % Leben, +1 Rüstung |
| Kettenblitz | 2 | Gegnertürme sind zu Wellenbeginn 3,5 s gelähmt. |
| Fluch | 2 | Gegnertürme: −40 % Schaden. In der Endlosen Belagerung: Horde −1 Rüstung |
| Königskarte | 3 | Im voll geladenen Stack: Spezialangriff des Königs |

## 7. Sterne, Booster und Schmiede

| Sterne | Name | Stärke | Glut-Aufschlag |
| --- | --- | --- | --- |
| ★ | Gewöhnlich | ×1 | +0 |
| ★★ | Selten | ×1,8 | +1 |
| ★★★ | Einzigartig | ×3 | +1 |
| ★★★★ | Mythisch | ×6,5 | +2 |
| ★★★★★ | Legendär | ×15 | +3 |

- Die Stärke gilt für Leben und Angriff von Monstern und für den Schaden von Türmen.
- Eine Karte kostet höchstens 7 Glut.
- Zauber und die Königskarte gibt es nur mit 1 Stern.
- Legendäre Karten tragen einen eigenen Namen, zum Beispiel Goblin-Häuptling oder Sturmspeer.
- Schmiede: 5 gleiche Karten mit gleich vielen Sternen ergeben 1 Karte mit 1 Stern mehr.

Booster „Kriegsbeute“:

- Preis 100 Gold, 5 Karten.
- Die letzte Karte hat mindestens ★★.
- Chance je Karte: ★★ 20 %, ★★★ 5 %, ★★★★ 1,2 %, ★★★★★ 0,2 %.
- Spätestens jedes 10. Booster enthält eine ★★★-Karte.

Gold:

| Anlass | Gold |
| --- | --- |
| Start | 200 |
| Sieg im Feldzug | 40, 60, 90, 130, 170, 220, 280 je nach Feldzug-Stufe |
| Erster Sieg auf einer Feldzug-Stufe | +100 |
| Niederlage | 15 |
| Gehaltene Welle | 6, Boss-Welle 20 |

Deckbau: Das Deck hat 30 Karten. Du kannst so viele gleiche Karten nehmen, wie du besitzt. Rekruten füllen freie Plätze auf. „Auto-Deck“ stellt ein Deck zusammen.

## 8. Felder

| Feld | Reihen | Wege | Wetter | Aussehen |
| --- | --- | --- | --- | --- |
| Kristall | 1 · 3 · 5 · 5 · 3 · 1 | 1 langer Schlangenpfad | Kristallfunken | blaugraue Platten, Kristalle am Rand |
| Zwillingspfad | 1 · 2 · 1 · 1 · 2 · 1 | 2 Wege, schmales Feld | Regen | moosgrüne Platten, dichter Wald, Gräber |
| Ödland | 1 · 4 · 4 · 4 · 4 · 1 | 2 Wege, die sich in der Mitte kreuzen | Asche | Sandstein, tote Bäume, Abendrot |
| Doppelflanke | 1 · 3 · 5 · 5 · 3 · 1 | 2 kurze Außenwege | Glut | rötlicher Basalt, glühende Zacken |
| Dreizack | 1 · 2 · 4 · 4 · 2 · 1 | 3 Wege: 2 Flanken und 1 gerader Weg durch die Mitte | Schnee | helle Eisplatten, verschneiter Wald |

Die äußeren Felder mit „1“ sind die Burgen. Alle anderen Felder sind Sockel.

## 9. Story

| Nr. | Kapitel | Thema | Freischaltung danach |
| --- | --- | --- | --- |
| 1 | Die Grenzwacht | Türme bauen | Stack mit 3 Plätzen |
| 2 | Der erste Gegenangriff | Der Stack | Stack mit 5 Plätzen, Zauber |
| 3 | Volle Wucht | Laden und Zauber | Türme bis Turmstufe 3 |
| 4 | Steinmetzkunst | Türme stapeln | Stack mit 7 Plätzen, Königskarte |
| 5 | Die Krone | Königskarte | Booster, 100 Gold |
| 6 | Kriegsbeute | Booster und Deckbau | Schmiede, 4 Goblins |
| 7 | Die Schmiede | Karten verschmelzen | Türme bis Turmstufe 5 |
| 8 | Der Herr der Grenze | Bossschlacht | Feldzug, Endlose Belagerung, 200 Gold |

- In Kapitel 1 hat deine Burg 20 Leben. Ohne einen Turm verlierst du.
- In den Kapiteln 2 und 4 baut der Feind höchstens 2 Türme. Zusammen mit dem frühen Ansturm entscheidet so meist innerhalb von 10 Runden ein Angriff.
- Die Kapitel 6 bis 8 steigern sich: feindliche Burg mit 24, 40 und 60 Leben, eigene Burg mit 30, 24 und 22 Leben. Der Feind spielt auf der Stufe Ritter.
- Kapitel 2 spielt auf dem Feld Ödland, Kapitel 4 auf Dreizack.
- Prüfskript: `node scripts/story.mjs` (Siegquote und Runden je Kapitel mit drei Bots).

## 10. Bildschirme

| Bildschirm | Inhalt |
| --- | --- |
| Start | Spielmodus, Story-Kapitel, Feld, König, Feldzug-Stufe, Sprache, Ton, Vibration, Grafik, Regeln, Altershinweis. Der Startknopf steht immer unten im Bild, daneben „Schlacht fortsetzen“, solange eine Schlacht offen ist |
| Kriegskammer | Sammlung (Antippen zeigt die Kartenansicht mit Knöpfen für das Deck), Deckbau, Booster, Schmiede, Erfolge, Spielstand sichern und wiederherstellen |
| Partie | 3D-Feld, Hand, Stack, Glut, Burg-Leben, Protokoll |
| Regeln | Kurzregeln, Datenschutz, Altershinweis. In der Partie zusätzlich „Partie verlassen“. Knopf „Diagnose“. |
| Diagnose | Datenschutztext, Schalter „Diagnose einschalten“ oder „Beenden“, Lauf-ID, letzte Einträge. Knöpfe: Datei speichern, Teilen, Kopieren. |
| Diagnose-Band | Oben, nur bei laufender Diagnose: „Diagnose aktiv · Lauf-ID“, „Datei speichern“, „Beenden“ |
| Partie-Ende | Ergebnis, Gold, neue Erfolge, „Nochmal“ |

### Startbildschirm je nach Fortschritt

- Neuer Spielstand: nur Kapitel 1 mit Text und Startknopf. Eine Zeile nennt, was danach kommt.
- Während der Story: die offenen Kapitel. Gesperrte Kapitel und Modi erscheinen nicht.
- Nach der Story: alle Modi. Die Beschreibung steht nur zur gewählten Kachel.

### Effekte

- Zauber zeigen beim Auslösen ihre Wirkung: Eissturm, Nebelschleier und Fluch an jedem gegnerischen Turm, Stärkungen an der eigenen Burg.
- Beim Spezialangriff eines Königs erscheint ein Banner mit Bild und Namen des Angriffs. Rot umrandet heißt: Der Feind greift an.
- Eine farbige Lichtkante zeigt die Seite: blau für deine Figuren und Türme, rot für die des Feindes.
- Figuren zucken bei Treffern. Wer stirbt, kippt um. Wer die Burg erreicht, holt aus und schlägt zu. Türme haben beim Schuss einen Rückstoß.
- Eine Burg zeigt Schaden: Ab der Hälfte ihrer Leben fehlt ein Turmdach, ab einem Viertel fehlen drei Dächer. Beide Stufen rauchen.
- Am Ende einer Partie stürzt die besiegte Burg in Zeitlupe ein. Dann erscheint das Ergebnis, das Gold zählt hoch.
- Bei „Bewegung reduzieren“ im System erscheint das Banner ohne Animation. Zeitlupe und Hochzählen entfallen.

## 11. Bedienung

1. Tippe eine Karte auf der Hand an. Die Kartenansicht zeigt sie groß mit Werten und Text.
2. Tippe bei Türmen auf einen leuchtenden Sockel. Tippe Monster und Zauber noch einmal an, dann gehen sie in den Stack.
3. Tippe auf „Stack auslösen“ oder „Zug beenden“.

- Statt zu tippen kannst du eine Karte nach oben aus der Hand aufs Feld ziehen. Einen Turm ziehst du auf seinen Sockel.
- Karten, die du nicht spielen kannst, sind trotzdem lesbar. Die Kartenansicht nennt den Grund.
- Tippe eine Karte in einem Stack oder in der nächsten Welle an, um sie zu lesen.
- Der Pfeil neben deinem Stack (Taste Z) nimmt die letzte Karte zurück. Das geht bis zum Zugende oder bis zum Auslösen, auch mehrmals. Nach einem Neuladen geht es nicht mehr.
- Während einer Welle und im gegnerischen Zug steht dort der Knopf „Pause“ (Taste P). Offene Regeln halten die Partie ebenfalls an.
- In der Endlosen Belagerung nennt die Kartenansicht die Wirkung der Zauber als Verteidigung.

- Das Spiel sichert die laufende Partie nach jeder Aktion. „Schlacht fortsetzen“ im Startbildschirm setzt sie fort.
- Wenn das Spiel während einer Welle endet, läuft die Welle ab dem letzten gesicherten Stand weiter.
- „Partie verlassen“ verwirft die Partie. Wenn eine Partie offen ist und du eine neue Partie beginnst, fragt das Spiel nach und verwirft die alte.
- Maus, Touch und Tastatur funktionieren. Karten sind mit Tab erreichbar.
- Hoch- und Querformat funktionieren, auch auf Geräten mit Notch.
- Das Handy vibriert kurz, wenn du eine Karte ausspielst, einen Turm baust oder eine Burg Schaden nimmt. Treffer der eigenen Burg sind länger. Sieg, Niederlage und voller Stack haben eigene Muster. Der Schalter erscheint nur auf Geräten mit Vibration.
- Oben rechts stehen das Tempo und der Menüknopf. Dahinter liegen auf dem Handy Ton, Vibration, Grafik, Chronik und Regeln. Auf großen Bildschirmen sind alle Knöpfe sichtbar.
- Auf dem Handy liegen die Handkarten nebeneinander. Bei schmalen Karten entfallen die Symbole vor den Werten: rot ist Angriff, grün Leben, violett Reichweite.
- Die Kamera füllt den Platz zwischen den Leisten. Ziehen dreht die Ansicht.
- Die Grafik hat die Stufen „hoch“ (HQ), „mittel“ (MQ) und „niedrig“ (LQ). Handys beginnen mit „mittel“. Läuft das Spiel dort nicht flüssig, senkt es zuerst schrittweise die Bildschärfe. Bei weniger als 27 Bildern pro Sekunde geht es bis auf „niedrig“. Eine selbst gewählte Stufe bleibt.

## 12. Erfolge und Ränge

- 27 Erfolge: Story-Kapitel, Feldzug-Stufen und Meisterstufen, Booster, Schmiede, Sternkarten, Sammlung, Wellen der Endlosen Belagerung, Siege mit allen Königen und auf allen Feldern, Tagesherausforderung (erster Sieg, 7 Tage Serie).
- 14 Ränge von Rekrut bis Legende der Grenze.
- XP: 1 XP je verdientem Gold, 100 XP je Erfolg.
- Das Spiel hat keine Werbung, keine Käufe und kein Tracking. Booster gibt es nur für erspieltes Gold.
- Das Spiel ist ab 12 Jahren empfohlen. Gründe: Fantasy-Kämpfe ohne Blut und Booster mit zufälligen Karten.
