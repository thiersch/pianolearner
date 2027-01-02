# Plan: nächste Funktionen

Jeder Schritt ist eine eigene Sitzung: `/clear`, dann **„Weiter mit dem nächsten Schritt aus PLAN.md“**.
Die Reihenfolge darf sich ändern; Abhängigkeiten stehen beim Schritt.

## Stand

- [x] 1. Automatisches Tempo
- [x] 2. Fortschritt sichern und übertragen
- [x] 2b. Song-Einstellungen übertragen
- [x] 3. Tägliche Übungseinheit
- [x] 4. Rhythmus-Auswertung
- [x] 5. Gleichmäßiger Anschlag
- [x] 6. Fortschritt für Lieder
- [x] 6b. Finger wahlweise von 0 bis 4 zählen
- [x] 7. Noten lesen lernen
- [x] 8. Deutsche Oberfläche
- [x] 9. Soundfonts als reine Daten
- [x] 10. Offline nutzen
- [x] 11. Übungen für die schwarzen Tasten
- [x] 12. Notenlesen in der täglichen Einheit
- [x] 13. Lied der täglichen Einheit nach schwierigen Takten wählen
- [x] 14. Freihandmodus: Übungen hintereinander ohne Mausklick
- [x] 15. Notenzeile bei den fallenden Noten
- [x] 15b. Lied „When the Saints Go Marching In“
- [x] 15c. Lieder „Bruder Jakob“, „Hejo, spann den Wagen an“ und „Kuckuck, Kuckuck, ruft’s aus dem Wald“
- [x] 16. Übungsverlauf
- [x] 17. Ein Lied Schritt für Schritt lernen
- [x] 18. Schwierigkeit der Lieder
- [x] 18b. Vier Melodien aus dem Fußballstadion
- [x] 19. Vom Blatt spielen
- [x] 19b. Vom Blatt spielen in der täglichen Einheit
- [x] 20. Gehör
- [x] 21. Haltepedal
- [ ] 21b. Übungen zum Pedalwechsel (pausiert, bis der Nutzer ein Pedal hat; überspringen)
- [x] 22. Gehör in der täglichen Einheit
- [x] 23. Zehn leichte und mittlere Lieder
- [x] 24. Lieder nach Phrasen statt alle vier Takte lernen
- [x] 25. Lieder des Nutzers: Klein Häschen, Heinrich der Vogler, Bella Ciao

## Ablauf pro Sitzung

1. Diesen Plan lesen und den ersten offenen Schritt nehmen, nur diesen einen.
2. Die genannten Dateien lesen. Die Vorgaben sind Vorschläge: Passt etwas nicht zum Code, anders lösen und hier notieren.
3. Umsetzen, mit Tests für die Logik. Oberflächentexte auf Englisch und Deutsch (`src/features/i18n`).
4. Prüfen (siehe unten), README ergänzen, Schritt hier abhaken und unter „Notizen“ festhalten, was spätere Schritte wissen müssen.
5. Committen und pushen: `finger-trainer` und per Fast-Forward `main` auf `origin`, nie `upstream`.
6. Dem Nutzer kurz berichten und auf das nächste `/clear` hinweisen.

## Prüfen

- `npx bun run check-types`, `npx prettier --check <geänderte Dateien>`, `npx bun test` (Testdateien am besten parallel, höchstens 4 zugleich).
- Entwicklungsserver: `node node_modules/@react-router/dev/bin.js dev --port 5199 --strictPort` (`npx react-router` funktioniert hier nicht). Am Ende beenden.
- Im Browser: Playwright ist nicht im Projekt, aber Chromium liegt unter `%LOCALAPPDATA%/ms-playwright`. Mit `--remote-debugging-port` starten und über CDP steuern.
- Noten simulieren: `(await import('/src/features/midi/index.tsx')).default.press(note, velocity)` und `.release(note)`. Den `Player` findet man über den React-Fiber des `canvas`, aufwärts bis `memoizedProps.value.currentSongTime` nicht mehr `undefined` ist (am Anfang ist es 0). `play()` wirkt erst, wenn der Song geladen ist.

## Wo was liegt

- `src/features/player/player.ts`: Wiedergabe, Wertung, Schleife (`playLoop_`), `Attempt` = was in einem Durchgang passiert ist
- `src/features/summary`: wertet einen `Attempt` aus; Anzeige in `src/pages/play/components/SummaryModal.tsx`
- `src/features/progress`: Übungspfade, Fortschritt (`exercises/progress` im localStorage), Empfehlungen
- `src/features/exercises`: Übungen und Zufallsteil
- `src/features/i18n`: Sprache und alle Oberflächentexte (`en.tsx`, `de.tsx`)
- `src/features/persist`: `usePersistedState` und `Storage` (localStorage mit Cache)
- `src/pages/play/page.tsx`, `src/pages/exercises/page.tsx`: die beiden Hauptseiten

## Schritte

### 1. Automatisches Tempo

**Ziel:** Beim Wiederholen einer Stelle steigt das Tempo nach sauberen Durchgängen und sinkt nach Fehlern.

- Schalter neben der Schleife, gespeichert in den Song-Einstellungen (`SongConfig`).
- In der Schleife jeden Durchgang einzeln werten. `finishAttempt_` ignoriert Schleifen bisher, und beim Rücksprung in `playLoop_` wird der `Attempt` nicht zurückgesetzt.
- Auch `hitNotes` und `lateNotes` beim Rücksprung prüfen, sonst gelten Noten aus dem vorigen Durchgang als getroffen.
- Vorschlag: ab 90 % +5 %, unter 70 % −10 %, dazwischen gleich; Grenzen 40 % und 100 %. Ohne Tastendruck (nur zuhören) nichts ändern.
- Kurz anzeigen, was sich ändert, und melden, wenn 100 % sauber erreicht sind.

**Fertig, wenn:** Eine Schleife mit simulierten Noten schneller und mit Fehlern langsamer wird, und das normale Spielen unverändert ist.

### 2. Fortschritt sichern und übertragen

**Ziel:** Den Fortschritt als Datei speichern und auf einem anderen Gerät laden.

- Zwei Knöpfe auf der Übungsseite. JSON mit Versionsnummer.
- Die gesicherten Schlüssel an einer Stelle auflisten, damit spätere Schritte ihre Daten nur eintragen müssen.
- Beim Laden prüfen und zusammenführen: je Übung gewinnt der neuere Stand (`lastPlayed`), `mastered` bleibt erhalten. Kaputte Dateien ändern nichts und geben eine klare Meldung.

**Fertig, wenn:** Sichern, Browserdaten löschen und Laden den Stand wiederherstellt.

### 2b. Song-Einstellungen übertragen

**Ziel:** Die Sicherung aus Schritt 2 enthält auch die Einstellungen je Song, vor allem die von Hand korrigierten Fingersätze.

- Sie liegen je Song unter `<settingsId>/settings` im localStorage (`persistence.ts`, `settingsId` in `src/pages/play/page.tsx`). `SECTIONS` in `backup.ts` kennt bisher nur feste Schlüssel: eine Sammlung nach Muster ergänzen, in der Datei unter einem eigenen Schlüssel. `Store` muss dafür Schlüssel auflisten können.
- `SongConfig` hat keinen Zeitstempel, und `getSongSettings` speichert schon beim ersten Öffnen die Voreinstellungen. Deshalb darf ein nur geöffneter Song keine echten Einstellungen überschreiben. Vorschlag: bei Änderungen durch den Nutzer einen Zeitpunkt mitspeichern, der neuere Stand gewinnt; ohne Zeitpunkt gilt der Stand als älter.
- `fingerOverrides` je Note zusammenführen, damit Korrekturen von beiden Geräten erhalten bleiben; bei Widerspruch gewinnt der neuere Stand.
- `tracks` enthält den ganzen `Track` aus der MIDI-Datei. Prüfen, ob für die Sicherung Hand, Ton und Instrument reichen.
- Lokale Lieder haben je Gerät eine zufällige Ordner-ID (`<Ordner-ID>/<Dateiname>`), ihre Einstellungen passen also auf einem anderen Gerät nicht. Entscheiden: über den Dateinamen zuordnen oder auslassen und das beim Sichern sagen.
- Beim Laden auch hier alles prüfen, bevor etwas geändert wird. Texte der Knöpfe und Meldungen anpassen, Dateien aus Schritt 2 müssen weiter funktionieren.

**Fertig, wenn:** Ein korrigierter Fingersatz nach Sichern, Löschen der Browserdaten und Laden wieder da ist und ein nur geöffneter Song nichts überschreibt.

### 3. Tägliche Übungseinheit

**Ziel:** 10, 15 oder 20 Minuten wählen, und die App stellt das Programm zusammen.

- Auffrischen (`getReviews`), aktuelle Übung, eine neue (`getSuggestion`, `getNextExercise`), zum Schluss ein Lied.
- Dauer aus Länge und Tempo der Übung schätzen, mehrere Durchgänge einplanen.
- Die Auswahl als reine Funktion mit Tests. Die laufende Einheit speichern, damit sie ein Neuladen übersteht.
- Die Zusammenfassung führt zum nächsten Teil der Einheit. Am Ende ein kurzer Abschluss, dazu die Übungstage in Folge.

**Fertig, wenn:** Eine Einheit sich von Anfang bis Ende durchspielen lässt, auch mit leerem Fortschritt und wenn alles gemeistert ist.

### 4. Rhythmus-Auswertung

**Ziel:** Zeigen, ob man zu früh oder zu spät spielt, und welche Hand oder welcher Finger eilt.

- Im `Attempt` für jede getroffene Note die Abweichung mit Vorzeichen in Millisekunden speichern (`processScoreData`; `calcDiff` rechnet das Tempo ein).
- Im Wartemodus nicht auswerten, dort ist das Timing bedeutungslos.
- Eine gleichmäßige Verschiebung kann an der Latenz des Keyboards liegen: Streuung und Unterschiede zwischen Händen und Fingern getrennt davon bewerten.
- In der Zusammenfassung höchstens ein bis zwei verständliche Aussagen, nur bei genug Noten.

**Fertig, wenn:** Simulierte frühe, späte und ungleichmäßige Durchgänge richtig beschrieben werden.

### 5. Gleichmäßiger Anschlag

**Ziel:** Zeigen, welche Finger zu laut oder zu leise spielen. Am besten nach Schritt 4, weil die Auswertung ähnlich ist.

- `MidiStateEvent` enthält `velocity`, `processScoreData` bekommt sie aber noch nicht.
- Finger mit dem Mittel derselben Hand vergleichen.
- Computertastatur, Maus und Keyboards ohne Anschlagdynamik liefern feste Werte: dann nichts anzeigen.

**Fertig, wenn:** Ein simuliert schwacher Ringfinger erkannt wird und bei festen Werten nichts erscheint.

### 6. Fortschritt für Lieder

**Ziel:** Die App merkt sich, welche Takte nicht klappen, und schlägt sie zum Üben vor.

- Fehler je Takt und Hand speichern, neuere Durchgänge zählen mehr. Schlüssel aus Quelle und ID, da es auch lokale Lieder gibt.
- Vorschlag: schwierige Takte in der Schleife, erst einzelne Hände, dann zusammen, mit automatischem Tempo (Schritt 1).
- In der Liederliste den Stand zeigen. Daten in die Sicherung aus Schritt 2 aufnehmen.

**Fertig, wenn:** Nach einem Durchgang mit Fehlern die richtigen Takte vorgeschlagen werden und nach sauberen wieder verschwinden.

### 6b. Finger wahlweise von 0 bis 4 zählen

**Ziel:** Ein globaler Schalter zeigt die Finger aller Übungen als 0 bis 4 (0 = Daumen) statt 1 bis 5. Voreinstellung bleibt 1 bis 5.

- Wunsch des Nutzers vom 02.01.2027. Gilt für die ganze App, nicht je Übung oder Song: Schlüssel im localStorage, Schalter auf der Übungsseite und in den Einstellungen der Spielseite.
- Nur die Anzeige ändern. Intern, in gespeicherten Fingersätzen (`fingerOverrides`, `practiceFingers`) und in der Sicherung bleibt es bei 1 bis 5. Eine Funktion an einer Stelle (Vorschlag: `src/features/fingering`), die alle Anzeigen benutzen.
- Sichtbare Nummern: `falling-notes.ts`, `sheet.ts`, `FingerLegend.tsx`, `ScoreView.tsx` (Auswahl), `musicxml.ts` (Notenblatt), `SettingsPanel.tsx`, `SummaryModal.tsx`, Fingerliste in `src/pages/exercises/page.tsx`.
- Auch Texte nennen Nummern: Titel, Beschreibungen und Hinweise in `exercises.ts` und `describeSkill` in `src/features/summary/index.ts`. Diese nicht blind ersetzen, dort stehen auch andere Zahlen.
- Auch für Lieder anwenden, sonst bedeutet dieselbe Zahl auf zwei Seiten Verschiedenes. Vor Schritt 8 erledigen, damit die Übersetzung die Nummern gleich einsetzt.

**Fertig, wenn:** Nach dem Umschalten nirgends mehr eine Nummer nach der alten Zählung steht, ein korrigierter Fingersatz derselbe Finger bleibt und die Einstellung ein Neuladen übersteht.

### 7. Noten lesen lernen

**Ziel:** Eine Note erscheint, man spielt die Taste. Schwierige Noten kommen öfter.

- Zuerst `src/pages/training` ansehen: Dort gibt es Ansätze (`phrases`, `speed`), die nicht verlinkt sind; in `routes.ts` haben beide denselben Pfad. Entscheiden, was sich wiederverwenden lässt.
- Stufen: Violinschlüssel, Bassschlüssel, beide, dann Vorzeichen. Zeichnen mit `src/features/drawing/sheet.ts`.
- Je Note Treffer und Antwortzeit speichern und die Auswahl danach gewichten. In die Sicherung aufnehmen.
- Neue Routen auch in `.github/workflows/deploy.yml` eintragen, sonst fehlt die Seite auf GitHub Pages.

**Fertig, wenn:** Eine Runde mit Keyboard und Maus funktioniert und falsch beantwortete Noten messbar öfter kommen.

### 8. Deutsche Oberfläche

**Ziel:** Deutsch und Englisch, umschaltbar, voreingestellt nach der Browsersprache.

- Kleine eigene Lösung mit typgeprüften Schlüsseln statt einer großen Bibliothek.
- Auch Übungstitel, Beschreibungen, Empfehlungen und die zusammengesetzten Sätze in `describeSkill` übersetzen. Diese als ganze Sätze je Sprache, nicht Wort für Wort.
- Deutsche Notennamen mit H und B (`noteLabels`).
- Umfangreich: bei Bedarf in 8a (Grundlage, Übungen, Spielseite) und 8b (übrige Seiten) teilen.

**Fertig, wenn:** Auf Übungs-, Spiel- und Liederseite im deutschen Modus kein englischer Text mehr steht.

### 9. Soundfonts als reine Daten

**Ziel:** Die Klangdateien enthalten nur noch Audiodaten und keinen Code. Das vermeidet Fehlalarme von Virenscannern (siehe „Umgebung“ in den Notizen).

- Die App führt die `.js`-Dateien nie aus: `loadInstrument.ts` lädt sie als Text, `parseMidiJsSoundfont` (`src/features/synth/utils.ts`) liest daraus JSON.
- `scripts/download-soundfonts.ts`: beide Pakete im Arbeitsspeicher entpacken, damit keine `.js`-Datei auf der Platte landet, und je Instrument eine `.json` schreiben (Tonname → Base64).
- Dabei jeden Eintrag prüfen: nur gültige Tonnamen mit MP3-Daten, sonst mit klarer Meldung abbrechen. `LICENSE.md` der Pakete behalten.
- `.version` muss auch das Format kennen, sonst gilt der alte Stand als aktuell. Alte `.js`-Dateien der Soundfonts aus `public/soundfonts` entfernen.
- `loadInstrument.ts` auf `.json` umstellen und prüfen, ob `scripts/render.ts` oder andere Stellen die alten Dateien brauchen.
- Schlägt Defender beim Herunterladen an: abbrechen und den Nutzer fragen, keine Ausnahme anlegen und nichts aus der Quarantäne holen.

**Fertig, wenn:** Klavier und ein weiteres Instrument im Browser klingen, `reverse_cymbal` wieder da ist und weder `public/soundfonts` noch ein frischer Build Soundfonts als `.js` enthält.

### 10. Offline nutzen

Am besten nach Schritt 9, damit gleich die neuen Klangdateien gespeichert werden.

**Ziel:** Die App auf dem Tablet installieren und ohne Internet verwenden.

- `src/pages/manifest.json` gibt es, aber `root.tsx` verlinkt es nicht. Pfade müssen mit `BASE_PATH` (`/pianolearner/`) funktionieren.
- Service Worker: App, Übungen und das Klavier speichern, andere Instrumente und Lieder erst bei Benutzung.
- Updates müssen ankommen: neue Version erkennen und nicht dauerhaft die alte zeigen.
- Mit dem fertigen Build und `BASE_PATH` prüfen, nicht mit dem Entwicklungsserver.

**Fertig, wenn:** Der Build nach einem Besuch ohne Netz lädt, eine Übung mit Ton spielt und ein neuer Build übernommen wird.

### 11. Übungen für die schwarzen Tasten

**Ziel:** Sicher auf schwarzen Tasten spielen, vom ersten Anschlag bis zu Tonleitern mit vielen Vorzeichen.

- Ausgangslage: Schwarze Tasten kommen bisher fast nur in den Tonleitern G, D, F, a, e und d, in „Dur und Moll“ und in der chromatischen Tonleiter vor. Leichte Übungen dafür fehlen.
- Vorschlag für eine eigene Gruppe „Schwarze Tasten“ (Englisch „Black keys“) mit eigenem Übungspfad, von leicht nach schwer:
  - Zweier- und Dreiergruppen finden: 2-3 auf Cis/Dis, 2-3-4 auf Fis/Gis/Ais, in mehreren Oktaven, mit Versetzen der Hand.
  - Wechsel zwischen weißer und schwarzer Nachbartaste mit jedem Fingerpaar.
  - Fünf-Finger-Lagen mit schwarzen Tasten: D-, A- und E-Dur, c-Moll, dann H-Dur.
  - Kleine Melodie nur auf schwarzen Tasten (Pentatonik), erst einzeln, dann mit liegender Quinte links.
  - Akkorde mit schwarzen Tasten: D, A, E, dann Es, As, B.
  - Daumenuntersatz nach einer schwarzen Taste als Vorübung, danach Tonleitern in B-, Es-, A-, E- und H-Dur. H-Dur liegt besonders bequem in der Hand.
- Fingersätze einzeln prüfen: Der Daumen gehört in Tonleitern nicht auf schwarze Tasten, Ausnahmen nur bei Akkorden und reinen Schwarztasten-Lagen. Die Tonleitern in B- und Es-Dur beginnen rechts nicht mit dem Daumen.
- Auch prüfen: Notation der Vorzeichen im Notenblatt, Zufallsteil (`random.ts`) in der jeweiligen Tonart, Empfehlungen in `summary`, Einbau in die tägliche Einheit.
- Texte in beiden Sprachen (`en.tsx`, `de.tsx`, `texts.de.ts`), danach `npx bun scripts/generate-exercises.ts`.

**Fertig, wenn:** Die Gruppe und der Pfad auf der Übungsseite stehen, die Fingersätze durch Tests abgesichert sind und die Übungen im Browser in allen drei Ansichten richtig aussehen.

### 12. Notenlesen in der täglichen Einheit

**Ziel:** Die tägliche Einheit enthält vor dem Lied ein bis zwei Runden Notenlesen, abschaltbar.

**Fertig, wenn:** Die Einheit über das Notenlesen zum Lied führt und ohne den Schalter wie bisher aussieht.

### 13. Lied der täglichen Einheit nach schwierigen Takten wählen

**Ziel:** Am Ende der Einheit kommt bevorzugt ein Lied, in dem noch Takte schwerfallen, statt nur täglich ein anderes.

- Auswahl in `pickSong` (`src/features/session/session.ts`), bisher nur nach Tag und Zahl der gemeisterten Übungen. Den Liederfortschritt als Parameter übergeben, damit die Funktion rein und testbar bleibt.
- Schwierige Takte liefert `getSongStatus` (`src/features/song-progress`, Art `hard`). Der Fortschritt liegt unter der ID aus den Einstellungen (`getSettingsId`), nicht unter der ID des Lieds.
- Vorschlag: Gibt es solche Lieder, unter ihnen täglich wechseln, sonst wie bisher. Damit nicht wochenlang dasselbe Lied kommt, bei nur einem schwierigen Lied an manchen Tagen ein anderes nehmen.
- Entscheiden: nur Lieder aus `SONGS` oder alle, die der Nutzer schon gespielt hat, auch lokale. Ein fest gewähltes Lied hat immer Vorrang.
- Auf der Karte den Grund nennen, z. B. „noch 3 schwierige Takte“. Den Text „Jeden Tag ein anderes“ anpassen.
- Prüfen, ob der Hinweis auf schwierige Takte (`PracticeHint.tsx`) in der Einheit erscheint. Durchgänge in der Schleife zählen dort bisher nicht mit (Notiz zu Schritt 3).

**Fertig, wenn:** Ein Lied mit schwierigen Takten in der nächsten Einheit bevorzugt wird, nach sauberen Durchgängen nicht mehr, und ohne Liederfortschritt alles bleibt wie bisher.

### 14. Freihandmodus

**Ziel:** Mehrere Übungen hintereinander spielen, ohne Maus, Touch oder Tastatur anzufassen. Nach einem Klick zum Start bleiben die Hände am Klavier, ein Timer führt weiter.

- Auf der täglichen Einheit aufbauen: Sie hat schon Teile, geplante Durchgänge und den Weg zum nächsten Teil (`src/features/session`, `goToNextPart`). Vorschlag: Schalter „Freihand“ auf der Karte (`SessionCard.tsx`) statt einer zweiten Programmauswahl.
- Nach jedem Durchgang die Zusammenfassung zeigen, dazu einen sichtbaren Countdown (Vorschlag: 10 Sekunden) und was als Nächstes kommt. Danach startet derselbe Teil neu oder der nächste beginnt, mit Vorzählen. `PAUSE_SECONDS` in `session.ts` an die echte Pause anpassen.
- Was nach dem Durchgang passiert, als reine Funktion mit Tests: wiederholen, schneller, ohne Warten oder weiter. Grundlage sind `advice` und `isPartDone`, heute in `SummaryModal.tsx` berechnet; gemeinsam nutzen statt verdoppeln.
- Timer: verbleibende Zeit der Einheit anzeigen. Entscheiden, ob bei abgelaufener Zeit der laufende Durchgang noch endet (Vorschlag: ja, danach zum Lied oder zum Abschluss).
- Steuern am Klavier: In der Pause soll man sofort weitergehen, wiederholen oder anhalten können, z. B. mit der tiefsten und höchsten Taste. Nur in der Pause auswerten, damit nachklingendes Spiel nichts auslöst, und die Belegung im Countdown anzeigen. Kleine Keyboards (49 oder 61 Tasten) bedenken.
- Nicht ins Leere laufen: Im Wartemodus bleibt die Wiedergabe ohne Eingabe stehen. Wird einen ganzen Durchgang lang nichts gespielt, anhalten statt weiterzählen. Solche Durchgänge dürfen weder Fortschritt noch Übungstag ergeben.
- Notenlesen (`src/pages/notes/page.tsx`): nächste Runde und nächster Teil ebenfalls von selbst.
- Bildschirm wach halten (Wake Lock API, nach einem Tabwechsel neu anfordern), sonst geht das Tablet beim Spielen aus. Ohne Unterstützung still weglassen.
- Ton braucht im Browser einen Klick. Der Start der Einheit genügt, solange die Seite nicht neu lädt; nach einem Neuladen wieder einen Startknopf zeigen.
- Ohne MIDI-Keyboard den Schalter erklären oder ausblenden. Zusammenfassung und Countdown müssen vom Klavier aus lesbar sein, also groß.

**Fertig, wenn:** Eine ganze Einheit samt Notenlesen und Lied nach dem ersten Klick nur mit (simulierten) MIDI-Eingaben bis zum Abschluss läuft, sich vom Klavier aus anhalten lässt und ohne den Schalter alles bleibt wie bisher.

### 15. Notenzeile bei den fallenden Noten

**Ziel:** In der Ansicht mit den fallenden Noten zeigt ein kleines Notensystem an einer freien Stelle dieselben Noten. So übt man Tasten und Notenlesen zugleich.

- Wunsch des Nutzers vom 02.01.2027. Abschaltbar in den Einstellungen der Spielseite, nur bei `falling-notes` sichtbar. Neues Feld in `SongConfig` auch in `CHECKS` eintragen (Notiz zu Schritt 2b) oder wie die Fingerzählung für die ganze App speichern.
- Zeichnen in `falling-notes.ts` mit den Funktionen aus `src/features/drawing/sheet.ts`, Vorbild ist `src/pages/notes/Staff.tsx`. Die Farben müssen zum dunklen Hintergrund passen; prüfen, ob sich alle Funktionen verkleinert und hell zeichnen lassen.
- Inhalt (Vorschlag): Violin- und Bassschlüssel mit Vorzeichnung, die gerade zu spielenden Noten hervorgehoben, dazu die nächsten. Farben wie bei den fallenden Noten, damit man sie zuordnen kann. Vorzeichen und Transponierung wie in `sheet.ts` (`SongVisualization`).
- Freie Stelle: einmal je Lied aus dem benutzten Tastenbereich bestimmen (links, rechts oder Mitte), damit das Feld beim Spielen nicht springt. Gibt es keine, halb durchsichtig oben. Fallende Noten, Pfeile und Taktnummern bleiben lesbar. Auf schmalen Bildschirmen prüfen, ob es überhaupt passt.
- Auch in den Übungen und im Wartemodus, dort bleiben die aktuellen Noten stehen, bis sie gespielt sind.

**Fertig, wenn:** Die Noten im System in einer Übung und in einem Lied mit Vorzeichen zu den fallenden Noten passen, nichts Wichtiges verdeckt ist (auch auf Tabletgröße) und ohne den Schalter alles aussieht wie bisher.

### 15b. Lied „When the Saints Go Marching In“

**Ziel:** „Oh, When the Saints Go Marching In“ steht in der Liederliste und lässt sich wie die anderen Lieder üben.

- Wunsch des Nutzers vom 02.01.2027. Das Lied gibt es bisher nicht im Projekt. Die Melodie ist ein gemeinfreies Spiritual, ein fremdes Arrangement aber nicht unbedingt: am besten selbst setzen (Melodie rechts, einfache Begleitung links) und als MIDI erzeugen, sonst nur eine Datei mit passender Lizenz nehmen.
- MIDI mit zwei Spuren, Taktart und Tonart, damit Hände und Vorzeichen stimmen, auch in der Notenzeile (Schritt 15). Die meisten Lieder haben keine Tonart in der Datei.
- Datei nach `public/music/songs`, Eintrag in `src/manifest.json`. Wie die Liste entsteht, steht in `scripts/generate.ts` und `scripts/songdata.ts`; `url` und `license` passend setzen.
- In `SONGS` (`src/features/session/session.ts`) nach Schwierigkeit einsortieren, also weit vorne. Deutscher Titel in `src/features/data/titles.ts` nur, falls er abweicht.

**Fertig, wenn:** Das Lied in der Liste steht, beim Abspielen richtig klingt und Notenblatt, Notenzeile und Fingersatz dazu passen.

### 15c. Lieder „Bruder Jakob“, „Hejo, spann den Wagen an“ und „Kuckuck, Kuckuck, ruft’s aus dem Wald“

**Ziel:** Alle drei Lieder stehen in der Liederliste und lassen sich wie die anderen üben.

- Wunsch des Nutzers vom 02.01.2027. Die Melodien sind überliefert und gemeinfrei, fremde Arrangements nicht unbedingt: selbst setzen wie in Schritt 15b, in `scripts/generate-songs.ts` (`ARRANGED_SONGS`). Bleiben die Hände in einer Lage, den Fingersatz in `src/features/data/fingerings.ts` eintragen.
- Das Kuckuckslied steht im Dreivierteltakt und ist sehr leicht, also weit vorne einsortieren. `generate-songs.ts` kann bisher nur Viervierteltakt (`BEATS_PER_MEASURE`).
- „Bruder Jakob“ und „Hejo“ sind Kanons: Nach einem einfachen Durchgang kann die linke Hand später einsetzen und dieselbe Melodie spielen, oder sie begleitet nur. „Hejo“ steht in Moll; zur Notiz über den Leitton (Schritt 11) passend setzen oder den Leitton weglassen.
- Eintrag in `src/manifest.json`, in `SONGS` (`src/features/session/session.ts`) nach Schwierigkeit einsortieren. „Bruder Jakob“ heißt auf Englisch „Frère Jacques“, der deutsche Titel gehört in `src/features/data/titles.ts`.

**Fertig, wenn:** Alle drei Lieder in der Liste stehen, richtig klingen und Notenblatt, Notenzeile und Fingersatz dazu passen.

### 16. Übungsverlauf

**Ziel:** Sehen, wie man über Wochen besser wird.

- Bisher speichert `src/features/progress` je Übung nur den letzten Stand. Jeden gewerteten Durchgang mit Zeitpunkt, Tempo und Genauigkeit festhalten, auch bei Liedern, dazu Übungszeit je Tag und Fehler je Finger.
- Platz im localStorage begrenzen: kompakt speichern, alte Durchgänge je Tag zusammenfassen. In die Sicherung aufnehmen und ohne Doppelte zusammenführen.
- Eigene Seite: Übungszeit je Woche, Tempo und Genauigkeit je Übung, Entwicklung der Finger. Die Kopfzeile hat kaum Platz (Notiz zu Schritt 8), deshalb von der Übungsseite verlinken. Neue Route auch in `deploy.yml`.

**Fertig, wenn:** Simulierte Durchgänge über mehrere Wochen richtig erscheinen und Sichern und Laden den Verlauf erhält.

### 17. Ein Lied Schritt für Schritt lernen

**Ziel:** Die App führt durch ein neues Lied, statt erst nach Fehlern Takte vorzuschlagen.

- Das Lied in Abschnitte von wenigen Takten teilen. Je Abschnitt erst rechts, dann links, dann zusammen, mit automatischem Tempo; danach Abschnitte verbinden, am Ende das ganze Lied.
- Auf `src/features/song-progress` aufbauen. Den Stand möglichst daraus ableiten statt getrennt speichern. Nächster Schritt als reine Funktion mit Tests.
- Die tägliche Einheit macht beim Lied dort weiter. Dafür müssen Schleifen in der Einheit und für die Übungstage zählen (Notizen zu Schritt 3 und 13), auch im Freihandmodus (Notiz zu Schritt 14).

**Fertig, wenn:** Ein kurzes Lied sich mit simulierten Noten vom ersten Abschnitt bis zum ganzen Lied lernen lässt, auch über mehrere Einheiten.

### 18. Schwierigkeit der Lieder

**Ziel:** Die Liederliste zeigt, wie schwer ein Lied ist, und die tägliche Einheit schlägt keine viel zu schweren vor.

- Berechnen aus Tempo, Notendichte, Sprüngen, Akkorden, schwarzen Tasten und Zusammenspiel der Hände. Die Stufen an der von Hand sortierten Liste `SONGS` prüfen.
- `difficulty` in `SongMetadata` gibt es schon, ist aber immer 0. Mitgelieferte Lieder beim Erzeugen der Daten berechnen, lokale beim Einlesen.
- In `pickSong` mit dem Fortschritt verbinden (offener Punkt aus Schritt 13).

**Fertig, wenn:** Die Liste sich nach Schwierigkeit sortieren lässt und ein einmal versuchtes, viel zu schweres Lied nicht mehr vorgeschlagen wird.

### 19. Vom Blatt spielen

**Ziel:** Kurze, immer neue Melodien nach Noten spielen, ohne fallende Noten. Fortsetzung des Notenlesens (Schritt 7).

- Zuerst `src/pages/training/phrases` und `src/features/theory/procedural.ts` ansehen und entscheiden, was sich übernehmen lässt. Der alte Ansatz ist unverlinkt und nur englisch.
- Stufen passend zu `src/features/reading`: nur Noten, die man schon kennt, erst eine Hand in Fünf-Finger-Lage, dann größerer Umfang, Rhythmen und beide Hände.
- Wertung wie in der Zusammenfassung, später auch in die tägliche Einheit.

**Fertig, wenn:** Eine Runde auf jeder Stufe spielbar ist und die Melodien nur Noten der Stufe enthalten.

### 19b. Vom Blatt spielen in der täglichen Einheit

**Ziel:** Ein bis zwei neue Melodien als Teil der Einheit, im Wechsel mit dem Notenlesen oder danach.

- Neue Art in `session.ts` mit der Stufe aus `getSuggestedSightLevel`, aber erst, wenn ihre Noten bekannt sind (`countUnknownNotes`).
- Jeder Durchgang braucht eine neue Melodie, auch im Freihandmodus: „noch einmal“ muss dort eine neue Adresse öffnen statt neu zu starten.

**Fertig, wenn:** Eine Einheit mit und ohne Freihandmodus durchläuft und jede Melodie neu ist.

### 20. Gehör

**Ziel:** Die App spielt etwas vor, und man spielt es nach.

- Stufen: einzelner Ton aus wenigen Tasten, Intervalle, kurze Melodien, Dur und Moll. Der erste Ton wird gezeigt, sonst bräuchte man ein absolutes Gehör.
- Gewichtung nach Fehlern wie in `reading.ts`. Noch einmal anhören jederzeit möglich, auch vom Klavier aus.

**Fertig, wenn:** Eine Runde mit Keyboard und Maus funktioniert und schwierige Intervalle öfter kommen.

### 21. Haltepedal

**Ziel:** Das Pedal klingt beim Spielen, danach Übungen zum Pedalwechsel.

- Bisher erkennt `src/features/midi` das Pedal nur als „etwas anderes als eine Taste“. Controller 64 auswerten und losgelassene Töne weiterklingen lassen, bis das Pedal oben ist.
- Die Wertung richtet sich weiter nach den Tasten. Klingt das Keyboard selbst, darf nichts doppelt klingen.
- Prüfen, ob Pedaldaten aus MIDI-Dateien gelesen und bei der Wiedergabe benutzt werden sollen.

**Fertig, wenn:** Simuliertes Pedal Töne hält und löst, kein Ton hängen bleibt (auch beim Verlassen der Seite) und ohne Pedal alles bleibt wie bisher.

### 21b. Übungen zum Pedalwechsel

**Pausiert seit 02.01.2027:** Der Nutzer hat noch kein Pedal.

**Ziel:** Akkorde mit dem Pedal verbinden: gleich nach dem Anschlag wechseln, ohne Lücke und ohne Vermischung.

- Erst beginnen, wenn der Nutzer den Klang aus Schritt 21 mit echtem Pedal gehört hat.
- Den Pedalwechsel werten: Pedal hoch beim neuen Akkord, kurz danach wieder unten. Bisher kennt der `Player` das Pedal des Nutzers nicht.
- Ohne Pedal ausblenden. Dafür merken, ob schon einmal eines benutzt wurde.

**Fertig, wenn:** Eine Übung mit simuliertem Pedal gewertet wird und ohne Pedal nirgends auftaucht, auch nicht in der täglichen Einheit.

### 22. Gehör in der täglichen Einheit

**Ziel:** Eine Runde Gehörbildung als Teil der Einheit, auch im Freihandmodus.

**Fertig, wenn:** Eine Einheit mit und ohne Freihandmodus durch diesen Teil führt und er sich abschalten lässt.

## Notizen

- **Schritt 1:** Regeln in `src/features/player/auto-tempo.ts`, Wertung in `startPass_`/`finishPass_` im `Player`, Anzeige in `TempoNotice.tsx`.
  - Ein Durchgang zählt nur ohne Sprung und ohne Tempowechsel ab dem Anfang der Schleife. Im Wartemodus ist das automatische Tempo aus; einschalten beendet den Wartemodus.
  - Mit automatischem Tempo beginnt `attempt` bei jedem Durchgang neu, sonst wie bisher erst beim Neustart.
  - Am Rand der Schleife: Zu früh gespielte erste Noten zählen zum nächsten Durchgang (`earlyKeys`, auch während des Countdowns). Letzte Noten, für die keine Zeit mehr blieb, werden nicht gewertet (`openNotes`). Für Schritt 4 beachten: Bei ihnen gibt es keine Abweichung.
  - Nebenbei behoben: Eine Schleife bis zum Ende des Songs blieb ohne Countdown stehen. `setRange` mit unverändertem Bereich springt nicht mehr.
  - Das Tempo gilt weiterhin für die ganze App und bleibt beim Wechsel des Songs erhalten. Für Schritt 3 bedenken: Eine Übung könnte langsamer beginnen als erwartet.
- **Schritt 2:** `src/features/backup/backup.ts`. Neue Daten sichern: einen Eintrag in `SECTIONS` ergänzen (Schlüssel, `parse` zum Prüfen, `merge` zum Zusammenführen).
  - Zusätzliche Schlüssel brauchen keine neue `VERSION`: Fehlende werden übersprungen, unbekannte ignoriert. Die Version nur erhöhen, wenn ältere Apps die Datei falsch verstehen würden.
  - Die Knöpfe stehen unter den Übungspfaden. Nach dem Laden liest die Seite nur den Übungsfortschritt neu; zeigt sie später weitere gesicherte Daten, auch diese in `onLoaded` neu laden.
- **Schritt 2b:** Prüfen und Zusammenführen in `src/features/persist/song-settings.ts`, in der Datei unter `songs/settings`.
  - Im `backup.ts` erzeugt `section(...)` einen Eintrag für einen einzelnen Schlüssel; Sammlungen implementieren `read` und `restore` selbst. Neue Felder in `SongConfig` auch in `CHECKS` eintragen, sonst fehlen sie in der Sicherung (die Typprüfung erinnert daran).
  - Auf der Spielseite ändert der Nutzer Einstellungen über `changeSongConfig` (setzt `changedAt`). `setSongConfig` ist nur für Voreinstellungen.
  - Lokale Lieder heißen in den Einstellungen `local/<Dateiname>` (`getSettingsId`), alte Schlüssel werden beim Start umgezogen. Gleichnamige Dateien aus verschiedenen Ordnern teilen sich die Einstellungen. Für Schritt 6 dieselbe ID verwenden.
  - Ein gelöschter Fingersatz kommt zurück, wenn die geladene Datei ihn noch enthält.
- **Schritt 3:** `src/features/session` (`session.ts` stellt zusammen, `days.ts` zählt die Übungstage), Anzeige in `src/pages/exercises/SessionCard.tsx` und in der Zusammenfassung.
  - Die Spielseite erkennt den aktuellen Teil an Quelle und ID, ein eigener Parameter in der Adresse ist nicht nötig. Jeder neue Teil beginnt mit vollem Tempo.
  - Ein Teil gilt als fertig, wenn die geplanten Durchgänge gespielt sind oder die Übung gemeistert oder zu schwer ist. Wer schnell meistert, ist also früher fertig als gewählt.
  - Durchgänge in der Schleife zählen nicht mit, weil es dafür keine Zusammenfassung gibt. Für Schritt 6 beachten: Übungstage werden ebenfalls nur bei einem beendeten Durchgang gespeichert.
  - Lied am Ende: täglich ein anderes aus der von Hand sortierten Liste `SONGS` (mehr Auswahl mit mehr gemeisterten Übungen) oder fest gewählt. Schritt 6 kann hier Lieder mit schwierigen Takten bevorzugen.
  - Die Übungstage sind in der Sicherung, die laufende Einheit und das gewählte Lied nicht.
- **Schritte 4 und 5:** Auswertung in `src/features/summary/playing.ts` (`getRhythm`, `getTouch`), Anzeige in `SummaryModal.tsx`.
  - `Attempt.hits` enthält je getroffener Note `offset` (Millisekunden, negativ = zu früh, im Wartemodus leer) und `velocity`. Wird eine Note beim nächsten Versuch verpasst, entfällt ihr Eintrag. Schritt 6 kann das mitnutzen.
  - Hände und Finger werden nur untereinander verglichen, die Latenz spielt dabei keine Rolle. Eine gemeinsame Verschiebung wird erst ab 60 ms genannt. Ein Unterschied muss mindestens drei Standardfehler groß sein; die Grenzwerte stehen oben in der Datei.
  - Mindestens 16 Noten insgesamt und 4 je Finger, sonst keine Aussage. In den kürzesten Übungen fehlen dafür einzelne Finger (Daumen, kleiner Finger).
  - Beim Anschlag braucht jede Hand mindestens 4 verschiedene Stärken, sonst gilt das Keyboard als ohne Dynamik.
  - Die Schwellen sind nur mit simulierten Noten geprüft. In Liedern kann ein lauterer Finger gewollt sein (Melodie), der Text beschreibt deshalb nur.
- **Schritt 6:** `src/features/song-progress` (Logik in `song-progress.ts`), Anzeige in `PracticeHint.tsx`, `SummaryModal.tsx` und als Marke in der Liederliste.
  - Je Takt und Hand ein Anteil Fehler, getrennt nach „beide Hände“ und „einzeln“, der neueste Durchgang zählt zur Hälfte. Schwierig ab 20 %. Übungen sind ausgenommen, sie haben ihren eigenen Fortschritt.
  - Ein Fehler gilt erst als behoben, wenn es im selben Tempo klappt. Langsamere saubere Durchgänge ändern nichts, der Wartemodus zählt als Tempo 0.
  - Gewertet werden Durchgänge bis zum Ende und Schleifen mit automatischem Tempo (`Player.finishedPass`). Abgebrochene Durchgänge und Schleifen ohne automatisches Tempo zählen nicht, ebenso das Üben einzelner Finger.
  - Takte vor der ersten und nach der letzten gespielten Taste einer Hand werden ausgelassen, dort hat man nur zugehört.
  - Auf der Spielseite startet `setStartRequest` die Wiedergabe erst, wenn neue Einstellungen im `Player` angekommen sind.
  - Die tägliche Einheit wählt ihr Lied weiterhin ohne Rücksicht auf schwierige Takte.
- **Schritt 6b:** `src/features/fingering/numbering.ts`, im Code über `useFingerNumbers()` (`getNumber`, `formatText`). Schlüssel `fingering/count-from-zero`, nicht in der Sicherung, wie die übrigen Anzeigeeinstellungen.
  - In Texten stehen Finger als `{1}` bis `{5}`, andere Zahlen (Taktschläge, Rhythmen) ohne Klammern. Titel und Beschreibungen von Übungen und der Text zu `recommendation.skill` deshalb immer mit `formatText` anzeigen. Ein Test prüft, dass in den Übungen keine Markierung fehlt.
- **Schritt 7:** Logik in `src/features/reading/reading.ts`, Seite unter `/notes` (`src/pages/notes`: `Staff.tsx` zeichnet mit `sheet.ts`, `Piano.tsx` ist eine Klaviatur aus Knöpfen für Maus und Finger).
  - Aus `training` wurde nichts übernommen: `speed` und die Übersicht `training/page.tsx` waren nicht erreichbar und sind gelöscht. `training/phrases` bleibt unverlinkt bestehen.
  - Nur die erste Antwort zählt, weiter geht es erst mit der richtigen Taste (auch die Oktave muss stimmen). Neue Noten haben Gewicht 3, sichere 1, falsche oder langsame bis 9. Zeiten sind auf 10 Sekunden begrenzt.
  - F♯ und G♭ werden getrennt gelernt. Umfang je Schlüssel bis zu einer Hilfslinie (C4 bis A5, E2 bis C4). Schmale Bildschirme zeigen nur die Tasten des gefragten Schlüssels.
  - Schlüssel `reading/progress`, in der Sicherung enthalten. Tägliche Einheit und Übungstage: siehe Schritt 12.
  - `id` einer Note ist der gespeicherte Schlüssel und wird nicht übersetzt, den Namen liefert `getReadingNoteName`.
- **Schritt 8:** In einem Zug erledigt, auch Startseite, freies Spiel und „Über“. Nur das unverlinkte `training/phrases` ist noch englisch.
  - Neuer Text: in `en.tsx` und `de.tsx` eintragen (die Typprüfung meldet fehlende) und mit `useTexts()` lesen. Sätze mit Werten sind Funktionen, damit jede Sprache ihren eigenen Satzbau hat. Anrede: du.
  - Neue Übung: deutschen Titel und Beschreibung in `src/features/exercises/texts.de.ts` ergänzen, ein Test erinnert daran. Titel mitgelieferter Lieder stehen in `src/features/data/titles.ts`, Instrumente in `src/features/synth/instrument-names.ts`, die Seite „Über“ in `GermanArticles.tsx`.
  - Empfehlungen enthalten keinen fertigen Satz mehr, sondern `skill` (Art, Hand, Finger); den Satz bilden die Texte.
  - Deutsche Notennamen (H, B, Fis) in `src/features/theory/note-names.ts`. Sie richten sich nach der Tonhöhe, weil die englischen Namen die Vorzeichen der Tonart weglassen.
  - Schlüssel `language`, nicht in der Sicherung. Ohne eigene Wahl gilt die Browsersprache.
  - Die Kopfzeile passt bei 768 px in beiden Sprachen, mehr Menüpunkte haben dort kaum Platz.
  - Parallele Tabs teilen sich den localStorage: Browserprüfungen, die die Sprache umschalten, nacheinander laufen lassen.
- **Schritt 9:** `scripts/soundfonts.ts` (Prüfen, Umwandeln, tar lesen, mit Tests), aufgerufen von `scripts/download-soundfonts.ts`. Die Pakete werden nur im Arbeitsspeicher entpackt.
  - Dateien: `public/soundfonts/SalC5Light2/acoustic_grand_piano.json` (Klavier, 4 MB) und `FluidR3_GM/<Instrument>.json` (129 Stück, je einige MB), Inhalt Tonname → Base64 einer MP3, 88 Töne (A0 bis C8). Dazu nur `LICENSE.md`.
  - Ändert sich das Format, `SOUNDFONT_FORMAT` erhöhen, dann lädt `predev`/`prebuild` alles neu (rund 30 Sekunden).
  - Für Schritt 10: Die Spielseiten laden neben dem Klavier immer auch `woodblock` und `agogo` für das Metronom. Diese beiden ebenfalls vorab speichern. Die Dateinamen enthalten keinen Hash, der Cache braucht dafür also eine eigene Version.
  - Schlägt ein Download fehl, versucht `loadInstrument` es beim nächsten Aufruf erneut. Vorher blieb jeder weitere Aufruf hängen.
- **Schritt 10:** `src/features/offline`: `service-worker.js` (läuft im Browser im Hintergrund), `updates.ts` (Anmelden, neue Version erkennen), `UpdateNotice.tsx` (Hinweis). `scripts/service-worker.ts` schreibt am Ende des Builds `sw.js` (`buildEnd` in `react-router.config.ts`), mit Tests.
  - Beim ersten Besuch gespeichert (rund 20 MB): App, Notenblatt, Übungen, Klavier, `woodblock` und `agogo`, abweichend vom Vorschlag auch alle mitgelieferten Lieder, weil sie zusammen nur 82 KB groß sind. Andere Instrumente erst bei Benutzung. Die Muster stehen oben in `scripts/service-worker.ts`.
  - Neue Übungen und Bilder werden von selbst aufgenommen. Neue Ordner in `public` dort eintragen, sonst fehlen sie offline.
  - Der Schlüssel im Cache enthält den Hash des Inhalts. Ein Update lädt daher nur geänderte Dateien, eine eigene Version für die Klangdateien ist nicht nötig.
  - Eine neue Version wartet, bis der Nutzer auf „Jetzt aktualisieren“ tippt oder alle Fenster der App geschlossen waren. Beim Aktualisieren laden alle offenen Tabs neu. Auf den Spielseiten erscheint der Hinweis nicht.
  - Ein nicht gespeichertes Instrument bleibt offline stumm, ohne Meldung.
  - Der Entwicklungsserver hat keinen Service Worker. Geprüft mit Chromium am Build mit `BASE_PATH`: Server beendet, Seiten geöffnet, Übung mit Ton gespielt, geänderter Build übernommen. Auf einem echten Tablet nicht geprüft.
- **Schritt 11:** 18 Übungen in der Gruppe „Black keys“ (`exercises.ts`), eigener Pfad `black-keys` nach den Tonleitern.
  - Die neuen Tonleitern (A, E, H, B, Es) stehen in dieser Gruppe, nicht bei „Tonleitern“. Die Akkorde sind nach Tonarten geordnet: A, D, E und Es, As, B.
  - Nur schwarze Tasten: Vorzeichnung Fis-Dur, damit kein Vorzeichen vor den Noten steht. „Zwischen Weiß und Schwarz“ hat die Vorzeichnung von G-Dur, sonst wechselt das Notenblatt zwischen Dis und Es.
  - Fingersätze: Tests in `exercises.test.ts` prüfen alle Tonleitern (kein Daumen auf schwarzen Tasten) und zählen auf, wo der Daumen dort liegen darf. Auch H-Dur als Fünf-Finger-Lage gehört dazu (linker Daumen auf Fis).
  - Zufallsteil: benutzt nur Tasten der Übung, bleibt also in der Tonart. Weiße und schwarze Tasten gelten jetzt als erreichbar, wenn sie zur Fingerzahl passen.
  - Empfehlungen und tägliche Einheit übernehmen neue Übungen von selbst.
  - Nebenbei behoben (`keyToNotes` in `key-signature.ts`): In der laufenden Notenansicht standen bei B-Tonarten ab B-Dur überflüssige ♭ vor den Noten, und Auflösungszeichen fehlten oder erschienen als ♭. Englische Notennamen nennen jetzt auch die Vorzeichen der Tonart (F# statt F in G-Dur).
  - Offen: Die laufende Notenansicht schreibt den Leitton in Moll mit ♭-Vorzeichnung weiterhin als Des statt Cis (Tonleiter in d-Moll). Das Notenblatt ist richtig.
- **Schritt 12:** Teil der Art `reading` in `session.ts`, seine `id` ist die Stufe (`getSuggestedLevel`: die erste mit unbekannten Noten, sonst Vorzeichen). Adresse `/notes?level=<Stufe>`.
  - Eine Runde bei 10, zwei bei 15 und 20 Minuten. Der Teil ist auch fertig, sobald alle Noten der Stufe bekannt sind.
  - Jede beendete Runde zählt jetzt als Übungstag, auch außerhalb der Einheit.
  - Schalter „Mit Notenlesen“ auf der Karte, Schlüssel `practice/reading`, voreingestellt an, nicht in der Sicherung.
- **Pfeile beim Umgreifen** (02.01.2027, `shifts.ts`): Ein Griff wird mit allen Fingern seit dem letzten Pfeil verglichen, nicht nur mit dem nächsten. Ein Fingerwechsel auf derselben Taste zeigt einen Pfeil, sobald die Hand die Taste verlässt.
  - Weiterhin ohne Pfeil: weites Strecken, das eine Hand gerade noch schafft, und kleine Verschiebungen um eine Taste (außer beim Daumen).
  - Lieder mit mehr als zwei Spuren: Nur die zwei Spuren, die einer Hand zugeordnet sind, bekommen Finger und Pfeile. Mit echten eigenen MIDIs des Nutzers nicht geprüft.
- **Viele Tabs im Browsertest:** Ab etwa sechs offenen Spielseiten schlug das Dekodieren der Klänge fehl. Tabs nach jeder Prüfung schließen.
- **Build mit `BASE_PATH` lokal:** In Git Bash `MSYS_NO_PATHCONV=1` voranstellen, sonst wird aus `/pianolearner/` ein Windows-Pfad und der Build bricht mit 404 ab.
- **Prüfen im Browser:** Der React-Fiber am `canvas` kann veraltet sein. Den aktuellen Stand über die Wurzel lesen (`stateNode.current`).
- **Umgebung:** Windows Defender hat am 02.01.2027 `reverse_cymbal-mp3.js` (Soundfont FluidR3_GM) in `public` und `build` als `ObfusScript.A!ml` in Quarantäne verschoben, vermutlich ein Fehlalarm. Dadurch stürzte der Entwicklungsserver beim Start ab (`UNKNOWN: unknown error, watch`); danach startete er wieder. VirusTotal meldet laut Nutzer nichts. Seit Schritt 9 sind die Klangdateien reine Daten, das Instrument ist wieder da und Defender meldete beim Herunterladen und Bauen nichts.
- **Schritt 13:** `pickSong` nimmt den Liederfortschritt entgegen, `countHardMeasures` (beide in `session.ts`) zählt die schwierigen Takte eines Lieds.
  - Berücksichtigt werden alle Lieder der Liederliste, die schwierige Takte haben, auch lokale und solche außerhalb von `SONGS`. Bei mehreren wechseln sie täglich. Bei nur einem kommt jeden dritten Tag ein anderes aus der üblichen Auswahl.
  - Wie schwer ein Lied insgesamt ist, spielt keine Rolle: Auch ein viel zu schweres, einmal versuchtes Lied wird vorgeschlagen. Abhilfe ist bisher nur ein fest gewähltes Lied.
  - Die Karte zeigt schon vor dem Start das Lied des Tages. Die Marke „noch 3 schwierige Takte“ wird bei jedem Anzeigen neu berechnet und nicht in der Einheit gespeichert.
  - Der Hinweis auf schwierige Takte erscheint auch in der Einheit. Durchgänge in der Schleife zählen dort weiterhin nicht: Wer nur schwierige Takte übt, sieht den Teil als „übersprungen“ und bekommt keinen Übungstag. Für Schritt 14 bedenken.
- **Schritt 14:** Ablauf als reine Funktionen in `src/features/session/hands-free.ts` (`planStep`, `getOtherStep`, `applyStep`), Pause in `HandsFreeBreak.tsx` (Spiel- und Notenseite), Übungszeit in `clock.ts`, Schalter und „schon geklickt“ in `useHandsFree.ts`. `isPartDone` steht jetzt in `session.ts`.
  - Tasten in der Pause: alles bis C2 gilt als tiefste, alles ab C6 als höchste Taste. Das passt ab 49 Tasten, kleinere Keyboards erreichen sie nicht. Höchste = sofort weiter, tiefste = anhalten; angehalten wählt die tiefste das jeweils andere (nächster Teil oder noch einmal). In den ersten 1,5 Sekunden zählt keine Taste.
  - Abweichend vom Vorschlag wird unter 70 % auch langsamer wiederholt (−20 %) und ab 90 % wieder schneller, auch bei Liedern, weil man das Tempo ohne Maus sonst nicht ändern kann.
  - Ist die Zeit um, endet der laufende Durchgang, dann folgt das Lied mit einem Durchgang oder der Abschluss. Die Zeit zählt nur beim Spielen und in der Pause, nach 60 Sekunden ohne Taste hält sie an. Schlüssel `practice/session-clock` und `practice/hands-free`, nicht in der Sicherung.
  - Beim Start im Freihandmodus wird eine gespeicherte Schleife ausgeschaltet, sonst endet der Durchgang nie. Wer in der Einheit von Hand eine Schleife startet, muss sie auch von Hand beenden.
  - Lokale Lieder, für die der Browser erst eine Freigabe verlangt, halten die Einheit an, bis man klickt.
  - Geprüft mit nachgebildetem MIDI-Gerät in Chromium, nicht mit einem echten Keyboard oder Tablet.
- **Schritt 15:** Inhalt und Platz als reine Funktionen in `src/features/SongVisualization/staff-layout.ts` (mit Tests), Zeichnung in `staff-panel.ts`, Schalter in `staff-setting.ts`.
  - Schlüssel `falling-notes/show-staff`, gilt für die ganze App, voreingestellt an, nicht in der Sicherung. Nur die Spielseite zeigt das System (`showStaff` am `SongVisualizer`), nicht das freie Spiel und die Vorschau.
  - Gleichzeitige Noten bilden eine Spalte, alle Spalten haben denselben Abstand. Die Notenlänge ist also nicht zu sehen, den Rhythmus zeigen die fallenden Noten. Die aktuelle Spalte bleibt stehen und rückt erst eine Viertelsekunde vor der nächsten weiter.
  - Schlüssel nach Hand wie in `sheet.ts`, aber Noten weit im Bereich des anderen Systems (jenseits der zweiten Hilfslinie) wechseln dorthin. Spielt nur eine Hand, gibt es nur die benutzten Systeme.
  - Platz: einmal je Lied und Fenstergröße, wo die wenigsten Noten verdeckt werden, am liebsten oben rechts. Passt es nirgends, wird es erst kleiner (`SIZES`), dann halb durchsichtig. Auf Handys fehlt es bei Liedern mit großem Umfang und im Querformat ganz.
  - Die Tonart lässt sich jetzt auch bei den fallenden Noten einstellen, solange das System an ist. Vielen Liedern fehlt sie in der Datei, dann stehen die Vorzeichen vor den Noten.
  - Offene Einstellungen verdecken das System, wenn es rechts steht. Der Leitton in Moll ist wie in `sheet.ts` als Des statt Cis geschrieben (Notiz zu Schritt 11).
- **Schritt 15b:** Eigenes Arrangement in G-Dur, zwei Strophen (erst liegende Zweiklänge links, dann Marschbegleitung), 33 Takte, 60 Sekunden. Der erste Takt ist der Auftakt mit einer Viertelpause davor.
  - Eigene Lieder stehen als Text in `scripts/generate-songs.ts`; `bun scripts/generate-songs.ts` schreibt die MIDI-Dateien. Ein Test meldet, wenn Datei oder Dauer in `src/manifest.json` nicht mehr dazu passen. Den Eintrag dort von Hand ergänzen: `scripts/generate.ts` ist nicht mehr benutzbar, `builtin-manifest.json` fehlt im Projekt.
  - Der berechnete Fingersatz wechselte unnötig die Lage. Bekannte Fingersätze für Lieder stehen deshalb in `src/features/data/fingerings.ts`, ein Finger je Taste und Spur; eigene Korrekturen des Nutzers gehen vor.
  - C-Dur mit schwarzen Tasten meiden: `parseMidi` behandelt C dann als unbekannte Tonart.
  - Die Lizenz des Arrangements ist als CC0 eingetragen.
- **Schritt 15c:** In `scripts/generate-songs.ts` beschreibt jetzt ein `Arrangement` ein Lied (Tempo, Schläge je Takt, Tonart, beide Hände als Text); `lower` setzt eine Melodie für die linke Hand eine Oktave tiefer.
  - Kanons: Nach einem Durchgang mit Begleitung beginnt die linke Hand, die rechte folgt zwei Takte später. Andersherum bräuchten bei „Bruder Jakob“ beide Hände gleichzeitig dasselbe G. Ein Test prüft das für alle eigenen Lieder.
  - `fingerings.ts` kennt jetzt mehrere Lagen je Spur, jeweils ab einem Takt.
  - „Hejo“ steht in e-Moll ohne Leitton, die Melodie folgt dem Liederbuch auf Wikibooks. Das Kuckuckslied ist jetzt das leichteste in `SONGS`; damit gehört „When the Saints“ nicht mehr zu den ersten drei (`EASY_SONGS`).
- **Schritt 16:** Daten und Auswertung als reine Funktionen in `src/features/history/history.ts`, Seite `/history` (`src/pages/history`), Schlüssel `practice/history`, in der Sicherung.
  - Abweichend vom Vorschlag werden nicht einzelne Durchgänge gespeichert, sondern gleich je Tag zusammengefasst: Übungszeit, je Übung und Lied die Zahl der Durchgänge und der beste vollständige, je Finger Töne und Fehler. Nach 400 Tagen bleibt nur die Zeit.
  - Die Tage sind nach Gerät getrennt (`practice/device`, nicht in der Sicherung). Ein Gerät ergänzt nur seine eigenen Tage, deshalb zählt das Laden derselben Sicherung nichts doppelt.
  - Gezählt werden auch Schleifen mit automatischem Tempo, einzelne Hände und ausgewählte Finger, in den Kurven stehen aber nur Durchgänge mit allen Noten. Im Wartemodus gibt es kein Tempo (gespeichert als 0).
  - Die Zeit läuft beim Spielen und beim Notenlesen (`usePracticeTime`), ab der ersten Taste und bis 60 Sekunden nach der letzten. Freies Spiel zählt nicht.
  - Neue Routen kennt der Entwicklungsserver erst nach einem Neustart. Für Schritt 19 und 20: Runden dort ebenfalls mit `usePracticeTime` zählen.
- **Schritt 17:** Ablauf als reine Funktionen in `src/features/song-progress/lesson.ts` (`getLessonStep`, `isLessonStepDone`), Anzeige in `PracticeHint.tsx`, `SummaryModal.tsx` und der Pause im Freihandmodus.
  - Nichts wird eigens gespeichert. Jede Art von Schritt hat ein höheres Zieltempo als die vorige (Abschnitt 80 %, zwei verbundene Abschnitte 90 %, ganzes Lied 100 %), deshalb reicht der Liederfortschritt, um den Stand zu erkennen. Wer die Tempi in `TEMPOS` ändert, muss diese Reihenfolge erhalten.
  - Abschnitte haben etwa 4 Takte (seit Schritt 24 nach Phrasen). Nach jedem neuen Abschnitt wird er mit dem vorigen verbunden. Was schon klappt, wird übersprungen; gehen Takte später wieder schief, führt das Lied dorthin zurück.
  - Das Angebot erscheint beim Öffnen eines Lieds, bis es ganz gelernt ist. Weggeklickt ist es nur bis zum nächsten Öffnen. Gibt es schwierige Takte, kommen außerhalb der Einheit diese zuerst, mit „Schritt für Schritt“ als zweitem Knopf.
  - Tägliche Einheit: Ein Lied, das noch nicht ganz klappt, beginnt beim nächsten Schritt statt mit einem Durchgang. Schleifen mit automatischem Tempo zählen jetzt als Übungstag und mit ihrer Zeit für den Teil (`loopSeconds`), auch bei Übungen.
  - `pickSong` bleibt bei den zwei zuletzt gespielten angefangenen Liedern (nicht mehr bei allen mit schwierigen Takten), sonst würde keines fertig. Angefangen heißt: schwierige Takte, nur einzelne Hände oder unter 100 % Tempo (`isInProgress`).
  - Freihandmodus: Ist ein Schritt geschafft oder die Zeit um, endet die Schleife mit einer Pause. Nach 60 Sekunden ohne Taste hält sie an.
  - Ein Klick auf „Starten“, bevor die Klänge geladen sind, wird jetzt nachgeholt.
  - Geprüft mit simulierten Noten in Chromium am Kuckuckslied: Schritte 1 bis 7 mit Neuladen dazwischen, dann mit vorbereitetem Stand die letzten zwei. Alle mitgelieferten Lieder nur als Test der Logik.
  - Browserprüfung im Zeitraffer: `Player.prototype.playLoop_` umhüllen, mehrmals je Aufruf mit festem `lastIntervalFiredTime` laufen lassen und davor die Tasten drücken; `/soundfonts/` mit `{}` beantworten, das Dekodieren dauert sonst bei mehreren Browsern sehr lange.
- **Schritt 18:** `getDifficulty` und `getDifficultyLevel` in `src/features/difficulty`, Wert von 0 bis 10 (0 = unbekannt), fünf Stufen. Gewichte und Grenzen sind an den mitgelieferten Liedern eingestellt.
  - Gemessen wird in Fenstern von 4 Sekunden; es zählen die schwereren Stellen (80 %). Nur die zwei Spuren der Hände werden bewertet.
  - Die Werte mitgelieferter Lieder schreibt `bun scripts/generate-songs.ts` in `src/manifest.json`, bei eigenen Liedern auch die Dauer. Ein Test meldet veraltete Werte. Lokale Lieder werden bei jedem Einlesen berechnet.
  - `pickSong`: Angefangene Lieder entfallen, wenn sie mehr als 1,5 (`MAX_STEP`) über dem schwersten verfügbaren oder schon gelernten Lied liegen. Wer ein solches Lied trotzdem täglich üben will, wählt es auf der Karte fest aus.
  - Weil `SONGS` jetzt 20 Lieder hat, kommt schon je 4 gemeisterte Übungen eines dazu (vorher 6), sonst würden die letzten nie frei.
  - `SONGS` bleibt von Hand sortiert, weil die Werte Lieder mit nur einer Hand recht niedrig einstufen.
  - Unter 640 px Breite fehlt in der Liederliste die Spalte mit der Länge, und die Stufe steht dort nur als Balken.
- **Schritt 18b:** Wunsch des Nutzers vom 02.01.2027: Glory Glory Hallelujah, Von den blauen Bergen, Triumphmarsch aus Aida, Auf in den Kampf. Nur gemeinfreie Melodien; „Seven Nation Army“, „Yellow Submarine“, „Go West“, „You’ll Never Walk Alone“ und „Olé, Olé, Olé“ sind noch geschützt.
  - Melodien mit Dateien von flutetunes.com verglichen, Begleitung selbst gesetzt. In `generate-songs.ts` bedeutet die Länge `t` einen Ton einer Triole.
- **Schritt 19:** `src/features/sight`: `melody.ts` erzeugt die Melodien aus Stufe und Startwert, `progress.ts` den Fortschritt (Schlüssel `sight/progress`, in der Sicherung). Auswahl unten auf `/notes` (`SightReading.tsx`), gespielt wird auf der Spielseite: `/play?source=generated&id=sight/<Stufe>&random=<Startwert>`.
  - Aus `training/phrases` und `procedural.ts` wurde nichts übernommen: Sie setzen fertige Takte aus Dateien zusammen und kennen keine Stufen. Beide bleiben unverlinkt.
  - Aufbau: zweimal vier Takte mit gleichem Anfangsrhythmus, Akkordtöne auf den betonten Schlägen, am Ende der Grundton. Sechs Stufen: rechts, links, neue Lagen, ganze Oktave, beide Hände, andere Tonarten (G, F, D, B).
  - Die Stufen enthalten nur Noten aus `reading`, aber nicht nur solche, die der Nutzer schon kennt. Stattdessen nennt die Auswahl die Zahl der unsicheren Noten.
  - Gewertet wird nur das erste Mal je Melodie. Beherrscht: drei hintereinander ab 90 %, in vollem Tempo und ohne Wartemodus.
  - Jede Melodie beginnt mit Notenblatt, ohne Fingersatz und stumm; von den Einstellungen bleiben nur Metronom, Countdown und Wartemodus (`getMelodySettings`). Die App spielt sonst alle Noten mit, das würde die Melodie verraten.
  - Übungstag und Übungszeit zählen, im Verlauf stehen die Melodien nicht einzeln.
  - Nur mit simulierten Noten in Chromium geprüft. Ob das Grundtempo (50 bis 60) für Anfänger passt, muss sich zeigen.
- **Schneller prüfen:** `bun test` aufgeteilt gleichzeitig starten, `exercises.test.ts` und `random.test.ts` je für sich; im Browser alle Stufen in parallelen Tabs mit `setBpmModifier(3)`.
- **Schritt 19b:** Teil der Art `sight` in `session.ts`, seine `id` ist `sight/<Stufe>`. Er kommt erst, wenn alle Noten der nächsten offenen Stufe bekannt sind (`getReadySightLevel`), und gehört zum Schalter „Mit Notenlesen“.
  - 15 und 20 Minuten: eine Runde Notenlesen und zwei oder drei Melodien. Bei 10 Minuten wechseln sich beide täglich ab. Sind alle Noten bekannt, kommen nur noch Melodien.
  - Im Freihandmodus öffnet „noch einmal“ eine neue Melodie, bei unter 70 % langsamer. Wurde gar nichts gespielt, bleibt es bei derselben.
- **Schritt 20:** Logik in `src/features/ear/ear.ts`, Seite `/ear` (`src/pages/ear`), verlinkt auf der Übungsseite neben dem Verlauf; im Menü ist kein Platz. Schlüssel `ear/progress`, in der Sicherung. Die Klaviatur ist die aus `src/pages/notes`.
  - Fünf Stufen: einzelne Töne ab C, Intervalle aufwärts, abwärts, Dur und Moll, Melodien aus vier Tönen. Eine Runde hat 10 Aufgaben. Gewichtet wird nach Fehlern wie beim Notenlesen, aber ohne Zeit.
  - Gezeigt wird die erste Taste, nach zwei falschen Tasten auch die richtige. Es zählt die erste Antwort, in Melodien für jeden Schritt einzeln. Akkordtöne dürfen in beliebiger Reihenfolge kommen.
  - Solange etwas vorgespielt wird, sind alle Tasten ohne Wirkung. Noch einmal anhören: Knopf, Leertaste oder alles bis C2; kleinere Keyboards brauchen den Knopf.
  - Übungstag und Übungszeit zählen. In der täglichen Einheit kommt das Gehör nicht vor.
  - `useQuestionSound` merkt sich, welche Töne gerade vorgespielt werden, damit das Loslassen einer Taste sie nicht abschneidet. Für Schritt 21 beachten: Das Haltepedal darf dort nicht mit dem Vorspielen durcheinanderkommen.
  - Geprüft in Chromium mit simulierten Tasten und Maus, der Klang selbst nicht gehört.
- **Schritt 21:** Zustand in `sustainPedalAtom` (`src/features/midi`), je Gerät getrennt; simulieren mit `midiState.setPedal(true)`. Die Ereignisse der Tasten sind unverändert, die Wertung merkt vom Pedal nichts.
  - Die Tasten des Nutzers klingen auf allen Seiten über `useKeySound` (`src/features/synth/key-sound.ts`), nicht mehr direkt über den Synthesizer. Beim Verlassen der Seite verstummt alles.
  - `useSynth` lieferte bisher bei jedem Rendern einen neuen Synthesizer, der die Töne des alten nicht beenden konnte. Beim Notenlesen und beim Gehör klangen Töne deshalb nach dem Loslassen weiter; jetzt enden sie mit der Taste.
  - Gehör: Beginnt eine Aufgabe, verstummen alle Tasten, auch gehaltene.
  - Pedaldaten aus MIDI-Dateien werden bei der Wiedergabe benutzt (`ringUntil` an der Note), je Kanal. Von den mitgelieferten Dateien haben nur vier welche: Arabesque, Clair de Lune, Für Elise und Mondscheinsonate. Notenlänge, Anzeige und Wertung bleiben gleich.
  - Aufnahmen im freien Spiel enthalten das Pedal. Nebenbei behoben: Ihre Anschlagstärke wurde falsch gespeichert.
  - Nicht beachtet: halb getretenes Pedal (ab 64 gilt es als unten) und Pedale mit vertauschter Richtung.
  - Geprüft mit nachgebildetem MIDI-Gerät in Chromium, nicht gehört und nicht mit echtem Pedal.
- **Schritt 22:** Art `ear` in `session.ts`, seine `id` ist die Stufe; die erste unvollständige (`getSuggestedEarLevel`), danach immer die Melodien.
  - Immer eine Runde, vor dem Lied. Bei 10 Minuten nur jeden dritten Tag und dann statt des Notenlesens.
  - Eigener Schalter „Mit Gehörbildung“ (`practice/ear`), voreingestellt an. Die Dauer einer Runde (90 Sekunden) ist geschätzt.
  - Im Freihandmodus beginnt die Runde erst, wenn die Klänge geladen sind. Lassen sie sich nicht laden, bleibt die Einheit dort stehen.
- **Schritt 23:** Wunsch des Nutzers vom 02.01.2027. Mary Had a Little Lamb, Alle meine Entchen, Hänschen klein, Jingle Bells, Largo (Dvořák), Oh! Susanna, Amazing Grace, Auld Lang Syne, Stille Nacht, Brahms’ Wiegenlied.
  - Zwei Strophen: erst gehaltene Zweiklänge, dann Begleitung in Bewegung. `accompany` in `generate-songs.ts` setzt sie aus Akkordnamen zusammen, für weitere Lieder wiederverwendbar.
  - Mit Dateien von flutetunes.com verglichen, außer „Alle meine Entchen“ und dem Largo: dort gab es keine Vorlage. Vom Largo ist nur das Hauptthema enthalten.
  - Jingle Bells und Stille Nacht stehen nicht in `SONGS`, die Einheit schlägt sie also nicht von selbst vor.
  - `SONGS` hat jetzt 28 Lieder, deshalb kommt schon je 3 gemeisterte Übungen eines dazu.
- **Schritt 24:** `getSections` in `src/features/song-progress/phrases.ts` bewertet jeden Taktstrich und sucht die günstigste Aufteilung. Dafür zählen lange Töne und Pausen der Melodie, Stellen, die wiederkehren, und die Nähe zu 4 Takten.
  - Abschnitte bestehen weiter aus ganzen Takten, weil Schleife und Fortschritt taktweise arbeiten. Ein Auftakt gehört zum Abschnitt davor und führt in der Schleife zurück zum Anfang; der erste Abschnitt enthält den Auftakttakt zusätzlich.
  - Gewichte an den mitgelieferten Liedern eingestellt. Nicht ideal: Aida (Phrasen von 6 Takten) und Hejo (Strophen von 6 Takten) werden weiter in Vierergruppen geteilt.
  - Gespeicherter Fortschritt bleibt gültig, er hängt an den Takten.
- **Schritt 25:** Vorlagen des Nutzers vom 02.01.2027 in `inputfiles/` (nicht im Repository). Melodien übernommen, Begleitung wie bei Schritt 23 selbst gesetzt.
  - Klein Häschen: nach den Akkorden der Vorlage. Der Urheber ließ sich nicht klären, als traditionell eingetragen; der Text ist nicht enthalten.
  - Heinrich der Vogler: nur die Oberstimme, zwei Strophen und der langsamere Schluss, aber alles im selben Tempo.
  - Bella Ciao: aus der Datei mit 16 Spuren nur die Melodie, von c-Moll nach a-Moll versetzt. Den Schluss der Strophe singt jede Strophe der Datei anders; übernommen ist die übliche Fassung (flutetunes.com).
  - `SONGS` hat jetzt 31 Lieder; damit alle frei werden, sind von Anfang an vier statt drei verfügbar (`EASY_SONGS`).
  - `generate-songs.ts` meldet jetzt, wenn eine Hand mehr Takte hat als die andere.
