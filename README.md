# Kobel

Ein 3D-Spiel für den Browser: Du bist ein Eichhörnchen, sammelst im Herbst Nüsse, vergräbst sie und musst sie im Winter unter dem Schnee wiederfinden. Läuft auf PC, Handy und mit Gamepad.

## Starten

`index.html` im Browser öffnen. Es gibt keinen Build-Schritt und nichts zu installieren.

Wer lieber über einen lokalen Server arbeitet (näher am späteren Hosting):

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

Zum Testen der Touch-Bedienung am PC `?touch=1` an die Adresse hängen und in den Entwicklerwerkzeugen die Handy-Ansicht einschalten.

## So läuft ein Jahr

1. **Herbst, 3 Tage:** Nüsse sammeln. Entweder am Boden vergraben oder in den Kobel bringen (Platz für 10 Nüsse).
2. **Winter, 2 Tage:** Gefressen wird zuerst der Vorrat im Kobel, danach zählen die Verstecke. Schnuppern zeigt eine Spur, wenn eines in der Nähe ist.
3. **Frühling:** Aus vergessenen Verstecken können Bäume wachsen. Sie bleiben in allen folgenden Jahren stehen, ab dem dritten Jahr sind sie kletterbar.

Mit jedem Jahr steigt der Bedarf für den Winter.

| Gegner | Wo | Was hilft |
|---|---|---|
| Häher | überall, nur im Herbst | verjagen, wieder ausgraben oder ein Loch antäuschen |
| Fuchs | im Wald | auf einen Baum klettern |
| Katze | im Garten | hochklettern |
| Habicht | auf freier Fläche | unter Bäume oder an einen Stamm |

Fuchs, Katze und Habicht lassen sich in den Einstellungen mit „Ohne Feinde“ abschalten.

## Steuerung

| Aktion | Tastatur und Maus | Touch | Gamepad |
|---|---|---|---|
| Laufen, klettern | W A S D oder Pfeiltasten | linke Bildhälfte ziehen | linker Stick |
| Umsehen | Maus | rechte Bildhälfte ziehen | rechter Stick |
| Springen, halten zum Gleiten | Leertaste | große Taste | A / Kreuz |
| Rennen (kostet Kraft) | Umschalt | Stick weit hinausziehen | B, R1 oder R2 |
| Graben, einlagern, schlafen | E, Enter oder Linksklick | Pfotentaste | X / Quadrat |
| Nuss fressen | F, Q oder Rechtsklick | Nusstaste | Y / Dreieck |
| Kamera näher, weiter | Mausrad | | |
| Pause | Esc oder P | Pausetaste | Start |

Der Lichtring zeigt, wo der nächste Sprung landet.

## Aufbau

```
index.html              Seite, Anzeige und CSS
favicon.svg             Symbol im Browser-Tab
apple-touch-icon.png    Symbol auf dem iPhone-Startbildschirm
js/three.min.js         Three.js r159
js/01-grundlagen.js     Mathe, Zufall, Einstellungen, Speicherstand
js/02-klang.js          Geräusche und Musik (live erzeugt)
js/03-texturen.js       gemalte Texturen, Materialien, Shader-Bausteine
js/04-gelaende.js       Höhenkarte, Wasser, Gras, Himmel, Tageszeit
js/05-baeume.js         Klettersystem und Bäume
js/06-welt.js           Haus, Zaun, Brücken, Platzierung, Fundstücke
js/07-tiere.js          Tiermodelle, Fell, Animation
js/08-spieler.js        Bewegung und Verfolgerkamera
js/09-gegner.js         Häher, Habicht, Fuchs, Katze
js/10-spiel.js          Eingabe, Nüsse, Tagesablauf, Anzeige, Hauptschleife
schrift/                Schriften samt Lizenzen
```

Modelle, Texturen und Töne entstehen beim Start im Code, es gibt dafür keine Dateien.

## Stellschrauben

| Was | Wo |
|---|---|
| Tageslänge, Anzahl der Tage, Tragkraft, Platz im Kobel | Konstanten oben in `10-spiel.js` |
| Nährwert der Nüsse | `NUESSE` in `10-spiel.js` |
| Winterbedarf je Jahr | `bedarf()` in `10-spiel.js` |
| Wie viele Nüsse pro Tag liegen | `streueNuesse()` in `10-spiel.js` |
| Lauf- und Klettertempo, Schwerkraft | `TEMPO` und `SCHWERE` in `08-spieler.js` |
| Verhalten der Gegner | `09-gegner.js` |
| Grafikstufen | `GRAFIK` in `01-grundlagen.js` |
| Himmel und Licht im Tagesverlauf | `TAG_HERBST` und `TAG_WINTER` in `04-gelaende.js` |

## Hosten

Den Ordner so, wie er ist, auf einen beliebigen Webspace für statische Dateien legen. Alle Pfade sind relativ, ein Unterordner funktioniert also auch.

`README.md` und `CLAUDE.md` braucht die Webseite nicht. Best Practice ist, sie beim Ausliefern auszuschließen, bei Cloudflare Workers zum Beispiel über eine Datei `.assetsignore`.

## Datenschutz

Das Spiel lädt nichts von fremden Servern. Spielstand und Einstellungen liegen nur im `localStorage` des Browsers (`kobel.stand`, `kobel.einstellungen`). Wer die Browserdaten löscht, löscht auch den Spielstand.

## Lizenzen

- Three.js: MIT (`js/three-LICENSE.txt`)
- Bagel Fat One und Rubik: SIL Open Font License 1.1 (`schrift/*-LICENSE.txt`)
