# CLAUDE.md

Hinweise für Claude Code in diesem Repo. Spielbeschreibung, Steuerung und Stellschrauben stehen in `README.md`.

## Rahmen

- Statische Seite ohne Build-Schritt, ohne npm, ohne Framework. Das soll so bleiben.
- `index.html` muss auch per Doppelklick (`file://`) laufen. Deshalb klassische `<script>`-Dateien statt ES-Modulen und kein `fetch` auf eigene Dateien.
- Nichts von fremden Servern laden (kein CDN, keine Google Fonts).
- Three.js ist r159, eine der letzten Versionen mit `three.min.js`. Danach entfällt die Datei. Ein Update heißt: Umstieg auf ES-Module und damit Ende von `file://`. Nicht nebenbei machen.
- Bezeichner, Kommentare und Spieltexte sind deutsch. Kommentare erklären das Warum, sodass man den Code selbst anpassen kann.
- `js/three.min.js` nie bearbeiten.

## Architektur

Alle Dateien teilen sich einen globalen Namensraum und werden in Nummernreihenfolge geladen. Eine neue Datei muss in `index.html` an der richtigen Stelle stehen.

- **`Spiel`** (10) ist der zentrale Zustand. `Spiel.stand` wird gespeichert, alles andere gilt nur für die Sitzung. `szeneArt` ist `titel`, `spiel` oder `film` (Frühling), `laeuft` ist bei Pause und offenen Tafeln `false`.
- **`Kletter`** (05) ist das Abstandsfeld aus Kegelstümpfen und Quadern. Was kletterbar oder fest sein soll, braucht `Kletter.ast()` oder `Kletter.kasten()`. Die sichtbare Geometrie allein hat keine Kollision. In `06-welt.js` erledigen `stange()` und `kasten()` beides zusammen, `nurBild: true` lässt die Kollision weg.
- **`Kacheln` / `Haufen`** (05) fassen Geometrie pro Weltkachel und Material zusammen. Neue feste Objekte dort anhängen, statt einzelne Meshes in die Szene zu legen (Zeichenaufrufe).
- **`Uni`** (01) enthält Werte, die viele Shader gemeinsam lesen: Zeit, Schnee, Frühling, Spieler- und Kameraposition, Sonne.
- **`Spieler`** (08) kennt die Zustände `boden`, `klettern`, `luft`. Er meldet nur Ereignisse, Ton und Effekte macht `Spiel.spielerEreignis`.
- **Gegner** (09) sind Zustandsautomaten: `z` ist der Zustand, `t` meist die Zeit darin.
- **Tiere** (07) werden als Körperteile an Knochen beschrieben (`planHoernchen`, `planVierbeiner`) und von `baueTier` vernetzt. Achsen: +z Nase, +y Rücken.
- Welt: 1 Einheit ist grob 0,4 m, -z ist Norden, der Kobelbaum steht bei (0, 0).

## Fallstricke

1. **Die Karte hängt an der Zufallsfolge.** `baueWelt` benutzt einen Generator mit fester Saat. Ein zusätzlicher oder weggelassener `r()`-Aufruf verschiebt alles danach, und Verstecke in Spielständen liegen plötzlich neben anderen Bäumen. Neue Zufallsdetails deshalb mit eigenem `zufall(saat)` bauen.
2. **Die Grafikstufe darf die Karte nicht verändern.** Immer alles auswürfeln und nur weniger zeichnen, siehe `zeichneKarte` und `SENKE`.
3. **Geteilte Hilfsvektoren.** `_w _r _f _q _s _F _G` (08) sowie `_ax _ay _nn _fc` (05) werden überall überschrieben. Nie über einen Funktionsaufruf hinweg darin etwas aufheben, sondern `clone()` oder einen eigenen Vektor nehmen.
4. **Spielstände müssen ladbar bleiben.** Neue Felder in `neuerStand()` fehlen in alten Ständen, also beim Laden ergänzen. Die `id` der `FUNDE`, die Schlüssel in `NUESSE` und die Baumarten stehen in Spielständen und dürfen nicht umbenannt werden.
5. **`hasel` ist ein Strauch** (`baueStrauch`) und kein Eintrag in `ARTEN`.
6. **Shader-Anpassungen** ersetzen `#include`-Zeilen von Three.js per `replace`. Passt der Text nicht, passiert still nichts. Neue Optionen in `naturMaterial` landen über `customProgramCacheKey` automatisch im Cache-Schlüssel.
7. **`localStorage`, Zeigersperre und Ton** können verweigert werden. Zugriffe laufen über `Speicher`, `Eingabe.fange` und `Klang.start`.
8. **Handys sind Zielgeräte.** Neue Bedienung braucht immer Tastatur und Touch, und die Anzeige muss im Hoch- und Querformat passen.

## Testen

Es gibt keine Testsuite. Das Spiel lässt sich aber ohne Echtzeit in der Browser-Konsole durchrechnen, auch ferngesteuert, etwa mit Playwright:

```js
Spiel.stopp = true;                      // Bildschleife anhalten
Spiel.starteTag();
Eingabe.tasten.KeyW = true;              // Taste halten
for (let i = 0; i < 300; i++) Spiel.tick(1 / 60);   // 5 Sekunden simulieren
Eingabe.tasten.KeyW = false;
Spiel.R.render(Spiel.S, Spiel.C);        // ein Bild zeichnen
[Spiel.sp.modus, Spiel.sp.pos];          // Zustand prüfen
```

Nützlich dabei:

- `Spiel.sp.setze(new THREE.Vector3(x, y, z))` versetzt das Eichhörnchen, `bodenHoehe(x, z)` liefert die Höhe dazu.
- `Spiel.tagT` ist die Tageszeit: 0 Morgen, 1 Nacht.
- `Einst.friedlich = true` schaltet Fuchs, Katze und Habicht ab.
- Headless-Chrome ohne Grafikkarte braucht `--use-angle=swiftshader --enable-unsafe-swiftshader`. Das ist sehr langsam, Bildraten daraus sagen nichts aus.

Vor dem Abschluss prüfen:

- Konsole ohne Fehler, auch ohne Shader-Fehler
- bei Änderungen an der Bewegung: Bäume, Hausdach, Stromleitung und Bach ausprobieren
- bei Änderungen am Ablauf: ein ganzes Jahr bis in den nächsten Herbst durchspielen
- bei Änderungen an der Welt: `Wald` ist auf allen drei Grafikstufen gleich
