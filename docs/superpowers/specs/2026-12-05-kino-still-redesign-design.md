# Lumen-Neugestaltung „Kino und Still“

Stand: 5. Dezember 2026. Status: Entwurf zur Freigabe.

## Warum

Lumen wirkt im Moment wie Stückwerk und „KI-generiert“, nicht wie aus einer Hand. Auf den Screenshots, die das zeigen, sieht man vor allem zwei Dinge. Erstens überall Kästen in Kästen: die Spielleiste als Kasten, die Store-Leiste als Kasten, die Kaufbox als Kasten mit Kästen darin, „Ist das Spiel relevant für dich?“ als Kasten. Zweitens ein Lila als Akzent auf allem. Dieses Lila ist der Windows-Akzent, den die Standardeinstellung „Windows“ übernimmt.

Ziel ist ein Lumen, das sich durchgängig, ruhig und edel anfühlt. Graphite (sluhtie/graphite-steam) ist der Maßstab für dieses Gefühl, aber keine Vorlage: Wir übernehmen weder Code noch Aussehen (siehe CLAUDE.md).

## Die Richtung (in Entwürfen abgestimmt)

Ausgewählt wurde eine Mischung aus zwei Entwurfsrichtungen:

- **Von „Kino“:** Die Grafik des Spiels scheint stark verschwommen und abgedunkelt hinter der ganzen Seite durch, nicht nur hinter dem großen Bild oben. Bedienleisten schweben als Glas-Pillen (durchscheinend, weichgezeichnet, feiner heller Rand, voll gerundet). Knöpfe sind voll gerundet.
- **Von „Still“:** Keine Kästen für Inhalte. Kaufbereich, „Passt zu dir“ und ähnliche Blöcke stehen direkt auf dem Hintergrund und werden nur durch Abstand und feine Linien getrennt. Die Store-Leiste ist schlichter Text mit einem Suchfeld, ohne Leiste darum.
- **Farbe aus dem Spiel:** Auf Seiten eines Spiels (Bibliotheks-Spielseite, Store-Seite eines Spiels) nehmen „Spielen“, „In den Warenkorb“, der Rabatthinweis, Auswahl und Fortschrittsbalken eine Farbe aus der Grafik dieses Spiels. Seiten ohne einzelnes Spiel (Startseite, Freundesliste, Menüs, Einstellungen, Store-Übersicht) bekommen helle Hauptknöpfe (fast weiß, dunkle Schrift) statt einer Farbe.

Referenz-Entwürfe (lokal, nicht im Repo): `.superpowers/brainstorm/1230-1796508313/content/blend-v2.html` (Variante „Hell“ für Seiten ohne Spiel) und `game-colors.html` (Farbe aus dem Spiel, an Cyberpunk 2077, Portal 2 und The Witcher 3).

Die Kinoseite (großer Trailer, Spielleiste ganz unten, aus #54) bleibt in Aufbau und Verhalten erhalten. Sie bekommt nur den neuen Anstrich.

## Ziele

- Alle Bereiche folgen derselben kleinen Sprache: ein Hintergrund, Glas nur für schwebende Leisten über Bildern, Inhalte ohne Kästen, runde Knöpfe, eine Hauptfarbe pro Seite.
- Die vier Stellen, die man ständig sieht, wirken wie eigens gebaut: die Spielleiste in der Bibliothek, die Store-Leiste, der Kaufbereich auf der Store-Seite eines Spiels und „Passt zu dir“.
- Jedes Spiel fühlt sich durch seine Farbe wie es selbst an, ohne dass sich der Aufbau ändert.

## Nicht-Ziele

- Kein eigener Ersatz für Steams Startseite, Bibliotheksraster, Seitennavigation oder Freundesliste. Diese Bereiche werden nur neu angestrichen.
- Keine neue Logik, keine neuen Funktionen außer der Spielfarbe.
- Kein Build-Schritt. Das Theme bleibt reines CSS und Browser-JS.

## Was ein Fehlschlag wäre, auch wenn es technisch funktioniert

- Es sieht wieder nach Baukasten aus: gleiche abgerundete Karten mit gleichem Schatten überall, Kästen in Kästen.
- Lila oder eine andere feste Farbe bleibt als Standard auf allem.
- Die Spielfarbe ist schlecht lesbar (gelber Knopf mit weißer Schrift, dunkelrotes Rot auf Schwarz) oder flackert beim Seitenwechsel.
- Der verschwommene Hintergrund macht Steam spürbar langsamer (Scrollen ruckelt, Lüfter dreht hoch).
- Es bricht beim nächsten Steam-Update, weil es sich auf gehashte Klassennamen stützt.
- Es sieht aus wie Graphite.

## Rahmenbedingungen

- Alles aus CLAUDE.md gilt, insbesondere:
  - Steams semantische Klassen statt gehashter Klassen.
  - Optionsdateien laden vor der Basis-CSS, also brauchen Optionsregeln höhere Spezifität.
  - `skin.json` wird nur beim Neustart von Steam neu gelesen.
  - RootColors nur `#rrggbb`.
  - Jede Änderung als eigener PR; Merge nur auf Ansage und bei grünem CI.
- `tools/check.js` bleibt die Wache für Schriftgrößen, das 4px-Raster, die drei Dauern und Satzschreibung. Neue Werte (Glas, Pillen-Radius, Unschärfe) kommen als Tokens nach `tokens.css`.
- Hover ändert nur Farbe, keine Bewegung.
- Geprüft im echten Client (mit `node tools/cdp.js`): Das Auslesen von Bildfarben per Canvas funktioniert im Hauptfenster von Steam. Das gilt für lokale Bibliotheksbilder unter `https://steamloopback.host/assets/...` und für Bilder von `shared.akamai.steamstatic.com` mit `crossOrigin = "anonymous"`. Store-Seiten sind nicht getestet. Dort liegt das Bild im selben CDN, also sollte es genauso gehen, ist aber beim Bauen zu prüfen.

## Wege, die wir abgewogen haben

1. **Nur neu anstreichen:** Steams Aufbau bleibt, nur Farben, Formen und Abstände ändern sich, dazu ein Skript für die Spielfarbe. Schnell und robust gegen Updates. Aber Steams Kästen-Aufbau bleibt sichtbar, und genau der stört.
2. **Alles selbst bauen:** Lumen ersetzt große Teile durch eigene Bausteine. Am meisten aus einem Guss, aber viel Arbeit und anfällig bei jedem Steam-Update.
3. **Mischweg (gewählt):** Alles neu anstreichen und nur die vier ständig sichtbaren Stellen selbst bauen oder tief umbauen. Begründung:
   - Der edle Eindruck entsteht dort, wo man ständig hinsieht.
   - Der Kaufbereich steckt schon heute in Lumens eigenem `store/hero.js`, die Kinoseite gibt es schon.
   - Der Rest muss nicht gegen Steam-Updates verteidigt werden.

## Entwurf

### 1. Fundament: Tokens und Hauptfarbe

`tokens.css` bekommt die neue Sprache als Tokens. Bestehende Namen bleiben, wo es geht, damit der Rest weiter funktioniert.

- **Glas** für schwebende Leisten:
  - Fläche: dunkles Grau, etwa 55 % deckend.
  - Weichzeichnung: etwa 24px.
  - Rand: weiß, etwa 9 % deckend.
- **Pillen-Radius** (`999px`) für Knöpfe, Suchfelder und schwebende Leisten. Die bestehenden Radien bleiben für Bilder und Medien.
- **Hauptfarbe:**
  - `--lumen-accent` und `--lumen-on-accent` bleiben die Namen, die alles benutzt.
  - Neuer Standardwert der Einstellung „Accent“: **„Game“**. Ohne Spielbezug ist die Hauptfarbe dann hell (etwa `#f4f4f4`) mit dunkler Schrift.
  - Die übrigen Werte (Windows, Sky, Violet, Mint, Amber, Rose, Custom) bleiben wählbar. Wer einen davon wählt, bekommt diese feste Farbe überall, auch auf Spielseiten.
- **Linien** zur Trennung von Inhalten: weiß, etwa 6–8 % deckend.

### 2. Farbe aus dem Spiel

Ein gemeinsames Skript, z. B. `shared/game-color.js`, als `window.LumenGameColor`:

- **Eingabe:** eine Bild-URL, nämlich das Hero-Bild des Spiels.
  - Bibliothek: über `appDetailsStore.GetHeroImagesForAppId`.
  - Store: die `library_hero.jpg` bzw. das Hero-Bild, das `store/hero.js` ohnehin kennt.
- **Ausgabe:** Hauptfarbe und dazu lesbare Schriftfarbe.
- **Vorgehen** (im Entwurf erprobt):
  - Das Bild klein auf ein Canvas zeichnen.
  - Den kräftigsten, nicht zu dunklen Ton suchen.
  - Seinen Farbton behalten, Sättigung auf mindestens etwa 60 % und Helligkeit auf etwa 58–68 % bringen.
  - Die Schrift wird dunkel oder hell, je nach Helligkeit der Farbe.
- **Lesbarkeit:** Zwischen Knopf und Schrift muss mindestens ein Kontrast von 4,5:1 erreicht werden, sonst wird nachgeregelt. Findet sich kein farbiger Ton (Schwarzweiß-Grafik), bleibt die helle Hauptfarbe.
- **Zwischenspeicher:** pro App-ID in `localStorage`, damit die Farbe beim zweiten Besuch sofort da ist und nicht aufblitzt.
- **Geltungsbereich:**
  - In der Bibliothek wird die Farbe nur auf den Container der Spielseite gesetzt (`.AppDetailsMain` oder dessen Elternteil). Die Seitenleiste, Menüs und der Rest des Fensters behalten die helle Hauptfarbe.
  - Auf der Store-Seite eines Spiels gilt sie für die ganze Seite.
- **Übergang:** Beim Wechsel zwischen Spielen blendet die Farbe in `--lumen-dur` über (nur Farbe).

### 3. Bibliothek: Spielseite und Spielleiste

- Die Spielleiste (Steams `.PlayBar` auf der Kinoseite) wird zur schwebenden Glas-Pille links unten über dem Bild:
  - „Spielen“ als voll gerundeter Knopf in der Spielfarbe.
  - Rechts daneben kurze Werte (Spielzeit, Erfolge mit dünnem Fortschrittsbalken) und die runden Symbolknöpfe.
  - Ohne Kasten um die einzelnen Werte.
  - Das Verhalten aus #54 bleibt: Trailer groß, Leiste ganz unten.
- Unter dem großen Bild liegt die verschwommene, stark abgedunkelte Spielgrafik als Hintergrund der ganzen Seite. Davor stehen die Inhalte (Aktivität, Erfolge, Freunde, „Mehr“) ohne eigene Kästen, getrennt durch Abstand und Linien.
- Beide Einstellungen „Bottom bar“ (Floating/Classic) und „Library page“ (Cinematic/Classic) funktionieren weiter. Die klassische Seite bekommt den Anstrich, aber nicht die Glas-Pille.

### 4. Store: Leiste, Kaufbereich, „Passt zu dir“

- **Store-Leiste** (`#store_nav_area`):
  - Kein Hintergrundkasten mehr.
  - Die Reiter sind Text in Sekundärfarbe, der aktive in voller Farbe.
  - Das Suchfeld ist eine Pille, die Wunschliste schlichter Text mit Zahl.
  - Über einem Bild (Store-Seite eines Spiels) liegt die Leiste als Glas-Pille, sonst ohne Fläche.
- **Kaufbereich** (`store/hero.js`, `store/hero.css`):
  - Der heutige Kasten mit Kästen darin wird aufgelöst.
  - Oben steht der Rabatthinweis als farbiger Text („−70 % bis 11. Dezember“), dann die Beschreibung, dann der Preis groß mit durchgestrichenem Altpreis.
  - Darunter „In den Warenkorb“ als breite Pille in der Spielfarbe, daneben „Wunschliste“ und „Medien“ als zurückhaltende Pillen.
  - Kein eigener Hintergrund; der verschwommene Spielhintergrund trägt.
- **„Passt zu dir“** (Steams `.recommendation_reasons` in der rechten Spalte):
  - Ohne Kasten.
  - Überschrift, dann eine Liste mit feinen Trennlinien: ähnliche Spiele mit Vorschaubildern, Nutzerreviews, Topseller, Freunde mit runden Avataren.
  - Die grünen Haken und die blaue Info-Markierung entfallen.
  - Steams eigene Texte bleiben (Sprache), nur die Darstellung ändert sich.
- **Hintergrund** der Store-Seite eines Spiels: dieselbe verschwommene Spielgrafik wie in der Bibliothek.

### 5. Der Rest: neuer Anstrich

Startseite, Spieleliste, Downloads, Freundesliste und Chat, Menüs, Einstellungen, Sammlungen, Store-Übersicht und Community bekommen dieselbe Sprache:

- Kästen in Kästen auflösen; wo Gruppen nötig sind, eine Fläche ohne Rahmen.
- Knöpfe als Pillen, Hauptknöpfe hell, Nebenknöpfe als leichte Fläche.
- Glas nur dort, wo etwas über einem Bild schwebt.
- `store/recolor.js` mappt Steams Blau weiter auf Lumens Tokens. Es passt automatisch, wenn die Tokens stimmen.

### Reihenfolge (je ein PR, jeweils im echten Steam geprüft)

1. Fundament: Tokens, Einstellung „Game“ als Standard, `shared/game-color.js` mit Tests.
2. Bibliothek: Spielseite und Spielleiste.
3. Store-Seite eines Spiels: Leiste, Kaufbereich, „Passt zu dir“, Hintergrund.
4. Neuer Anstrich für den Rest, ggf. auf mehrere PRs verteilt.

Nach Schritt 1 bis 3 ist der neue Eindruck schon dort sichtbar, wo man am meisten hinsieht.

## Werkzeuge

- Keine zusätzlichen Millennium-Plugins nötig.
- Die Claude-Skills `frontend-design` und `design-taste-frontend` dienen als Prüfung bei jedem Schritt: Wirkt etwas beliebig, nach Baukasten oder „KI-generiert“?
- Geprüft wird mit Screenshots aus dem echten Client.

## Entscheidungen nach der Prüfung (meine Festlegungen, korrigierbar)

- **Hauptfarbe ohne Spiel ist durchgehend neutral:**
  - Auch Auswahl, Fortschrittsbalken und Fokusring werden hell bzw. weiß.
  - Links sind Textfarbe mit Unterstreichung beim Überfahren.
  - Steams Farbskalen und `store/recolor.js` folgen derselben Hauptfarbe. Es bleibt bei einem Token, `--lumen-accent`.
- **Bestehende Nutzer:** Wer noch die alte Standardeinstellung „Windows“ gespeichert hat, wird einmalig auf „Game“ umgestellt (in `js/lumen-settings.js`, mit Merker, dass es passiert ist). Wer bewusst eine andere Farbe gewählt hat, behält sie.
- **Klassische Varianten** („Library page: Classic“, „Store trailer: Classic“):
  - Spielfarbe und verschwommener Hintergrund gelten auch dort.
  - Steams eigener Kaufkasten bekommt nur den allgemeinen Anstrich, also flach, mit Warenkorb-Pille in der Spielfarbe. Editionen, Bundles und DLC werden nicht umgebaut.
- **Spielfarbe in der Bibliothek:** Sie wird auf `:root` gesetzt und beim Verlassen einer Spielseite (Routenwechsel) zurückgenommen, nicht auf `.AppDetailsMain` begrenzt. So passen Menüs und Dialoge, die von der Spielleiste aus aufgehen und außerhalb des Containers liegen, ebenfalls. Die abgeleiteten Tokens und Steams Farbskalen rechnen sich daraus automatisch neu.
- **Kaufbereich, Inhalte:** Die Reviews-Zusammenfassung bleibt als eine Textzeile. Abzeichen (Steam Deck, Controller …) wandern zu den Fakten unter dem Bild.
- **Kaufbereich, Platz:** Er bleibt im großen Bild über dem laufenden Trailer, wie auf der heutigen Kinoseite, aber ohne Kasten:
  - Lesbar wird er durch einen weichen dunklen Verlauf von der Seite, auf der der Text steht, und von unten.
  - Unter dem großen Bild beginnt der verschwommene Spielhintergrund mit Fakten, Medien und „Passt zu dir“.
  - Der Kasten `.lumen-hero__box` (heute Glasfläche mit Rand) entfällt.

## Dem Bauenden überlassen

- Genaue Selektoren und wie die verschwommene Spielgrafik technisch hinter die Seite kommt. Etwa als verkleinertes, per CSS weichgezeichnetes Bild in einem festen Hintergrund-Element. Dabei auf Leistung achten: kein `backdrop-filter` auf großen, scrollenden Flächen.
- Feinwerte (genaue Deckkraft, Unschärfe, Abstände) innerhalb der Tokens und Raster.
- Tests nach dem bestehenden Muster in `test/` (jsdom, `page()`/`load()`), insbesondere für die Farbauswahl und die Kontrastregel.
