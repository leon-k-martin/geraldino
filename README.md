# Geraldino · geraldino-musik.de

## Lokal bearbeiten

Im Projektordner mit Node.js 22 oder neuer `node server.mjs` starten.
[Startseite](http://127.0.0.1:8010/) und [Webmaster](http://127.0.0.1:8010/admin/) öffnen.
Der Server lauscht nur auf 127.0.0.1. Auf diesem Rechner kann jeder mit Zugriff auf den Server
ohne Token speichern. Speichern ändert die lokale `index.html` und legt neue Bilder in `static/img/` ab.
Offene Seiten derselben lokalen Adresse laden nach dem Speichern neu. GitHub bleibt unverändert. Strg+C beendet den Server.
Ein einfacher statischer Dateiserver reicht zum Anschauen der Seite. Zum Bearbeiten ist der lokale Server nötig.

## Webmaster

Unter „Termine“ oder „Alben“ nach einem Eintrag suchen und ihn zum Bearbeiten auswählen.
Die Suche kombiniert Wörter in beliebiger Reihenfolge. „furth 2027“ findet auch „Fürth“.
Nach dem Speichern bleibt der Filter erhalten, solange der bearbeitete Eintrag sichtbar ist.

Für Termine, Alben, Seiten, Lieder und Musikdienste gelten dieselben Schritte. Mit **+** einen Eintrag anlegen
oder eine Zeile zum Ändern öffnen. „Abbrechen“ und Esc im Dialog fragen vor dem Verwerfen nach.
„Löschen“ fragt nach. ⌘S oder Strg+S führt die gelbe Formularaktion aus. Bei Liedern und Musikdiensten
übernimmt sie die Änderung ins Album. Erst das Speichern des Albums sichert alle Änderungen zusammen.

## Seiten

„Home“ enthält die Begrüßung und das Porträt. Das Logo führt zur Startseite.
Mit **+** einen Abschnitt mit Überschrift, Text und optionalem Bild oder Link hinzufügen.
Linktext und Bildbeschreibung lassen sich ergänzen, sobald der Link oder das Bild vorhanden ist.
Ein kurzer Menüname hält die Navigation übersichtlich. Ohne Menüname gilt die Überschrift.
Die Adresse bleibt beim Umbenennen erhalten. Nur selbst hinzugefügte Abschnitte lassen sich löschen.

Unter **Reihenfolge** mit den Pfeilen die Abschnitte verschieben. Die Vorschau zeigt das Menü.
Speichern übernimmt die Reihenfolge für die Startseite und die Navigation zusammen. Home bleibt oben.
Logo, Fußzeile, soziale Medien und Seitentitel stehen unter der Liste.

„Seitenvorschau“ zeigt die Änderungen neben dem Formular, auf schmalen Bildschirmen darüber. Externe Player bleiben ausgeschaltet.

## Veröffentlichen

Sobald diese Version bereitgestellt ist, den [Webmaster](https://geraldino-musik.de/admin/) über HTTPS öffnen.
Mit einem Fine-grained GitHub-Token für `leon-k-martin/geraldino` anmelden.
Das Konto braucht Schreibzugriff und der Token „Contents – Read and write“. Abmelden oder Neuladen beendet die Sitzung.

1. Bereich wählen und die Felder bearbeiten. Die Vorschau zeigt die Änderungen am Text.
2. Für Bilder JPG, PNG oder WebP bis 10 MB wählen. Die lange Seite wird auf höchstens 1600 Pixel verkleinert.
3. Termine einzeln hinzufügen, ändern oder löschen. Auch zwei Konzerte am selben Tag und Ort sind möglich.
4. Speichern veröffentlicht über GitHub Pages. Bei einem Konflikt den Entwurf kopieren, neu laden und mit der aktuellen Fassung abgleichen.

## Termine

Überschriften stehen unter „Seiten“ → „Termine“.
Pro Vorstellung einen Eintrag anlegen. Das Datum lässt sich als `15.03.2027` oder ohne Punkte als `15032027` eingeben. Über das Kalendersymbol kann man den Tag auch auswählen. Unter „Fotos“ können mehrere Bilder ausgewählt und einzeln entfernt werden.

Hinweise wie die Förderung einer Konzertreihe stehen im Hinweisfeld des betreffenden Termins. Beginn, Adresse, Telefonnummer und beide Links sind optional. Ein einzelner Link öffnet sich über den Titel. Bei zwei Links führt der zweite über den Veranstaltungsort oder die Stadt zum Ziel. Deutschland und Österreich verwenden dieselbe Ortszeit. Bei unbekannter Uhrzeit das Feld leer lassen.

Der Monatskalender zeigt vergangene und kommende Konzerte. Ein blauer Ring markiert heute (Ortszeit Berlin), Rot die Konzerttage. Ein Klick auf einen Konzerttag markiert den Eintrag und öffnet bei früheren Terminen das Archiv. Bei mehreren Einträgen am selben Tag führt ein erneuter Klick zum nächsten Eintrag.

Identische aufeinanderfolgende Auftritte am selben Tag erscheinen mit beiden Uhrzeiten in einer Zeile. Jeder Auftritt behält sein eigenes MusicEvent mit startDate, Ort und Mitwirkenden. Gemeinsame Angaben werden per HTML-Microdata und itemref verknüpft.

## Diskografie

Unter „Alben“ auch nach Liedern oder Erscheinungsjahr suchen.
Titel, Jahr und Interpret eintragen. Im selben Formular können Cover, Beschreibung, Label, Genre,
Kennnummer, Dienstlinks und einzelne Lieder mit Dauer, Credits und Hörprobe gepflegt werden.
Unter „Titelliste“ und „Musikdienste“ öffnet **+** einen neuen Eintrag. Bestehende Zeilen anklicken,
um die Details zu ändern. Mit den Pfeilen die Reihenfolge ändern.
Unter „Startlied beim Klick aufs Cover“ ein Lied mit Hörprobe oder direktem Lied-Link wählen.
Links zu ganzen Alben und Playlists gehören unter „Musikdienste“.
„Automatisch“ verwendet den Albumplayer oder die erste abspielbare Hörprobe.
Die Auswahl bleibt beim Umsortieren und Umbenennen erhalten. Beim Entfernen des Liedes
oder seines abspielbaren Links gilt wieder „Automatisch“. Ein Klick auf ein Dienstsymbol
öffnet direkt den jeweiligen Dienst. Je nach Anbieter muss man dort auf Wiedergabe drücken.

Jede Änderung am Jahr sortiert die Diskografie neu. Gleiche Jahrgänge behalten ihre Reihenfolge.

Die ersten drei Links erscheinen als Symbole am Cover. Die Titelliste und alle Dienste sind im Player erreichbar. Spotify, Apple Music, TIDAL und YouTube laden erst
bei Auswahl eines Covers oder Dienstes. Andere Links öffnen im eigenen Tab.
Hörproben sind externe Audiolinks. Ohne JavaScript bleiben die aufklappbaren Details und Links erreichbar.

Quellen für den Import sind der [offizielle Katalog](https://geraldino.net/musik/alle-alben/),
[Apple Music](https://music.apple.com/de/artist/geraldino/26245214),
[Spotify](https://open.spotify.com/artist/4o4KOGfDvLfmKn5HSC9aE5),
[die Plomster](https://open.spotify.com/artist/4dYUfYpnlgCnZSo7Y4LD4I),
[Geraldinos Biografie](https://geraldino-kunst.de/about/) und die
[Diskografie](https://de.wikipedia.org/wiki/Geraldino_%28Kinderliedermacher%29).
Jahre beziehen sich möglichst auf die Erstveröffentlichung, ersatzweise auf die digitale Ausgabe.
Die Titellisten folgen vorrangig den Originalausgaben, ergänzend dem Apple-Katalog.
[Kindermusikkaufhaus](https://kindermusikkaufhaus.de/geraldino/) und [album.link](https://album.link/)
lieferten weitere Angaben und Dienstlinks. Bei „Greatest Hits“ fehlt die verifizierte Titelliste.
Cover stammen aus dem offiziellen Katalog und ergänzend aus dem Apple-Katalog.
Vor Veröffentlichung die Nutzungsrechte prüfen. Kein automatischer Abgleich mit den Plattformen.

Nicht verwendete Illustrationen liegen ausschließlich lokal unter `_archive/`. Das Verzeichnis
ist von Git ausgeschlossen. Der lokale Webmaster-Server liefert es nicht aus.

## Entwicklung

`music.js` steuert den Player. `services.js` ordnet Adressen den Diensten zu.
`static/img/services.svg` enthält lokale Symbole aus [Simple Icons](https://simpleicons.org/) 13.21.0
und das Deezer-Symbol aus 9.21.0. Radio und Gras stammen von geraldino.net.

Kein Build-Schritt. Alle redaktionellen Inhalte stehen in `index.html`. Vor lokalen Änderungen den aktuellen GitHub-Stand holen.
`admin/schema.js` definiert die Listen und Felder für Termine, Alben, neue Seiten, Musikdienste und Lieder.
`admin/editor.js` und `admin/fields.js` erzeugen die Dialoge und Eingabefelder.
`admin/pages.js` verwaltet feste und neue Abschnitte sowie die Navigation. `admin/photos.js` verarbeitet Bilder in allen Formularen.
`admin/local.js` speichert über `server.mjs`
mit Versionsprüfung und atomarem Austausch der HTML-Datei. Die Katalogeinträge verwenden MusicAlbum- und MusicRecording-Microdata.
`admin/release.js` verwaltet die Diskografie, `admin/dates.js` den Kalender.
`calendar.js` trennt das Archiv von den kommenden Terminen. `script.js` berücksichtigt die Kopfhöhe beim Scrollen.

`admin/github.js` speichert die Seite und neue Bilder gemeinsam in einem Commit.
Der Webmaster aktualisiert `main` nur per Fast-Forward, um parallele Änderungen zu schützen.
Alte Bilder bleiben im Repository. Keine Zugangsdaten einchecken.

Bei installiertem Playwright und Chrome prüft `node tests/site.cjs` die Website mit simuliertem GitHub
und simulierten Musikdiensten. `node tests/local.cjs` testet alle Einträge und echte lokale Schreibvorgänge
in einer temporären Kopie.
