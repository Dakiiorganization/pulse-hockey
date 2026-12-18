# Pulse Hockey

das ist ein test


Airhockey im Neon-Look für Handy und Browser. Spiele zu zweit an einem Gerät, gegen den Bot oder online gegen Freunde.

**[Jetzt spielen](https://kayge88e.github.io/pulse-hockey/)**

<img src="docs/screenshot.png" alt="Spielfeld mit zwei Schlägern und Puck" width="260">

## So wird gespielt

Bewege deinen Schläger mit dem Finger oder mit gedrückter Maustaste und schieße den Puck ins gegnerische Tor. Wer zuerst 7 Tore hat, gewinnt.

| Gegner | Beschreibung |
|---|---|
| **2 Spieler** | Beide spielen am selben Gerät, das zwischen ihnen liegt. |
| **Gegen Bot** | Schwierigkeit: Locker, Normal oder Stark. |
| **Online** | Eine Person erstellt einen Raum und gibt den 4-stelligen Code weiter. Die andere tritt damit bei. Wer den Raum erstellt hat, wählt die Items und startet. |

Rollt der Puck über ein Item, wirkt es für die Person, die ihn zuletzt berührt hat:

| Item | Wirkung |
|---|---|
| **+** Riesen-Schläger | Dein Schläger wird 8 Sekunden lang größer. |
| **-** Gegner Mini | Der gegnerische Schläger wird 8 Sekunden lang kleiner. |
| **S** Tor-Schild | Dein Tor ist 8 Sekunden lang geschützt. |
| **!** Turbo-Puck | Der Puck wird sofort schneller. |

## Lokal starten

Du brauchst [Node.js](https://nodejs.org) ab Version 24 und [Git](https://git-scm.com). Wenn du `nvm` nutzt, wechselst du mit `nvm use` im Projektordner auf die passende Version.

```bash
git clone https://github.com/kayge88e/pulse-hockey.git
cd pulse-hockey
npm install
npm run dev
```

Öffne danach die angezeigte Adresse im Browser, normalerweise `http://localhost:5173`. Änderungen am Code sind dort sofort sichtbar.

Ein Doppelklick auf `index.html` reicht nicht, das Spiel braucht den lokalen Server.

### Auf dem Handy testen

1. Verbinde Handy und Computer mit demselben WLAN.
2. Starte `npm run dev -- --host`.
3. Öffne die Adresse hinter „Network“ im Handybrowser.

### Alle Befehle

| Befehl | Wirkung |
|---|---|
| `npm run dev` | Startet das Spiel lokal. |
| `npm test` | Führt die automatischen Tests aus. |
| `npm run lint` | Prüft den Code auf typische Fehler. |
| `npm run build` | Baut die fertige Version in den Ordner `dist`. |
| `npm run preview` | Zeigt die gebaute Version lokal an. |

## Aufbau

Das Projekt besteht aus HTML, CSS und JavaScript. [Vite](https://vite.dev) startet und baut es, [Firebase](https://firebase.google.com) verbindet die Spieler im Online-Modus.

```text
index.html            Aufbau der Seite und des Menüs
src/
  main.js             Startpunkt: verbindet alle Teile, Ablauf eines Matches
  menu.js             Menü, Pause, Endstand, Punkteanzeige
  input.js            Touch- und Maussteuerung
  style.css           Aussehen
  logic/              Spielregeln, ohne Grafik und ohne Internet
    config.js         Spielwerte wie Torgröße oder Siegpunkte
    state.js          Aktueller Spielzustand
    physics.js        Puck, Banden, Tore, Kollisionen
    items.js          Items und ihre Wirkung
    bot.js            Computergegner
    loop.js           Gleiches Tempo auf jedem Bildschirm
    events.js         Meldet Ereignisse wie Treffer und Tore
  view/               Spielfeld zeichnen, Partikel, Töne
  online/
    firebase.js       Räume in der Datenbank
    online.js         Abgleich zwischen beiden Spielern
    validate.js       Prüft empfangene Daten
tests/                Automatische Tests
database.rules.json   Zugriffsregeln für die Datenbank
```

**Guter Einstieg zum Ausprobieren:** Ändere in `src/logic/config.js` zum Beispiel `WINNING_SCORE` oder `GOAL_WIDTH`.

### So funktioniert der Online-Modus

Wer den Raum erstellt, ist der Host. Sein Gerät berechnet das Spiel und schickt den Stand etwa 30-mal pro Sekunde über Firebase. Das andere Gerät zeigt ihn gespiegelt an und schickt nur die Position des eigenen Schlägers zurück.

Bricht die Verbindung ab, wartet das Match, bis die Person wieder da ist. Nach einem Neuladen der Seite kann sie mit demselben Code erneut beitreten, sofern sie nicht der Host ist.

## Änderungen veröffentlichen

1. Erstelle einen Branch und committe deine Änderungen.
2. Öffne einen Pull Request. GitHub führt Code-Prüfung, Tests und Build automatisch aus.
3. Nach dem Merge in `main` wird die Webseite automatisch aktualisiert. Den Fortschritt zeigt der Reiter „Actions“.

### Einmalige Einrichtung

Beides erledigt, wem das Repository und das Firebase-Projekt gehören.

**GitHub Pages:** Stelle unter *Settings → Pages → Build and deployment → Source* auf **GitHub Actions** um.

**Datenbankregeln:** Öffne in der [Firebase-Konsole](https://console.firebase.google.com) die *Realtime Database*, dann den Reiter *Regeln*. Ersetze den Inhalt durch den aus `database.rules.json` und klicke auf *Veröffentlichen*.

Die Regeln verhindern, dass jemand alle Räume auflistet oder beliebige Daten ablegt. Wer einen Raum-Code kennt oder errät, kann auf diesen Raum aber zugreifen. Speichere dort deshalb keine persönlichen Daten.

Der Firebase-Schlüssel in `src/online/firebase.js` darf öffentlich sein. Den Zugriff steuern die Datenbankregeln.

### Online-Modus ohne echte Datenbank testen

Dafür brauchst du zusätzlich Java ab Version 21. Starte die lokale Datenbank und das Spiel in zwei Terminals:

```bash
npx firebase-tools emulators:start --only database --project demo-pulse-hockey
npm run dev:emulator
```

Öffne das Spiel dann in zwei Browserfenstern nebeneinander. Die Regeln aus `database.rules.json` gelten in diesem Testbetrieb nicht.
