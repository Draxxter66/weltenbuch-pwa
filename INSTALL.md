# Weltenbuch – als App auf dem Startbildschirm

Die App ist jetzt eine **PWA** (Progressive Web App). Sie lässt sich wie eine
normale App installieren und startet dann ohne Browserleiste.

Es gibt zwei Wege. Sie unterscheiden sich darin, **wer die Dateien ausliefert**.

---

## Weg A – Nur auf diesem Gerät (schnell, aber abhängig)

Der Service Worker legt alle Dateien im Browser ab. Danach startet die App
auch dann, wenn der Server **nicht** läuft.

1. Server einmal starten: `node dev/serve.js`
2. Chrome öffnen: `http://127.0.0.1:8123/index.html`
3. Menü (⋮) → **„Zum Startbildschirm hinzufügen"** oder **„App installieren"**
4. Bestätigen. Das Icon erscheint auf dem Startbildschirm.

**Ab hier läuft die App ohne Server.** Getestet: Server aus, Seite laden,
alle Module geladen, Stil geladen, Daten im Speicher schreibbar.

### Die Grenze dieses Weges

- **Keine Updates.** Der Browser behält die Fassung, die er zuletzt gesehen
  hat. Neue Versionen brauchen wieder den Server.
- **Der Cache kann verschwinden.** Leert der Browser seinen Speicher (oder
  räumt Android ihn weg), ist die App weg, bis der Server wieder läuft.
- **Der Server läuft nur, solange PocketCode läuft.** Android beendet
  Hintergrundprozesse – dann ist `127.0.0.1:8123` tot. Für installierte
  Apps ist das egal (sie kommen aus dem Cache), für Updates nicht.

Kurz: Weg A ist gut zum Ausprobieren, aber kein dauerhafter Ersatz.

---

## Weg B – Richtig hosten (dauerhaft, unabhängig)

Die Dateien liegen im Netz, die App wird von dort installiert. Danach braucht
sie **keinen Server auf dem Gerät** – nie wieder.

### Was hochgeladen wird

Nur diese Dateien und Ordner:

```
index.html
style.css
script.js
config.js
manifest.webmanifest
sw.js
icons/
art/logo.png
art/symbol.png
```

**Nicht** hochladen: `dev/` (nur Entwicklungswerkzeug), `art/probe/`,
`.pocketcode/`, `.style.bak.css`. Die Datei `.gitignore` hält sie beim
Hochladen automatisch draußen.

### Optionen

| Dienst | Aufwand | Bemerkung |
|---|---|---|
| **Netlify Drop** (`app.netlify.com/drop`) | ZIP oder Ordner ablegen | kostenlos, sofort eine URL, HTTPS |
| **GitHub Pages** | Repo anlegen, Dateien hochladen, Pages einschalten | kostenlos, Versionen nachvollziehbar |
| **Cloudflare Pages** | wie Netlify | kostenlos, sehr schnell |

Nach dem Hochladen bekommst du eine Adresse wie
`https://weltenbuch.netlify.app`. Diese am Handy in Chrome öffnen →
„App installieren". Fertig.

### GitHub Pages – Schritt für Schritt

Das Repo ist `https://github.com/Draxxter66/Weltenbuch`.

**1. Einmal auf dem Handy hochladen** (PocketCode, Git-Bildschirm):

- Zahnrad → *Initialisieren*, Branch `main`
- Remote: `https://github.com/Draxxter66/Weltenbuch.git`
- Auf dem Startbildschirm des Projekts: *Auf GitHub sichern*

**2. Pages einschalten** (im Browser, github.com):

- Repo → *Settings* → *Pages*
- *Source*: **Deploy from a branch**
- *Branch*: **main**, Ordner **/ (root)** → *Save*
- Nach ein bis zwei Minuten steht dort:
  `Your site is live at https://draxxter66.github.io/Weltenbuch/`

**3. Installieren**

Diese Adresse am Handy in Chrome öffnen → „App installieren". Ab jetzt braucht
die App keinen Server und keinen Rechner mehr.

### Wie Updates ankommen

Weil die Adresse eine echte Webseite ist, holt der Service Worker jede neue
Fassung selbst – auch wenn PocketCode geschlossen ist. Nach dem Hochladen
einfach die App einmal schließen und öffnen; sie lädt sich neu.

Hängt sie doch einmal fest: *Optionen → App-Fassung → Neu laden*.

### Der Schlüssel gehört nicht ins Repo

`config.js` enthält **keinen** Key, und das bleibt so: Das Repo ist öffentlich.
Der Key wird in der App unter *Optionen → KI-Endpunkt* eingetragen und liegt
nur im Speicher des Geräts. Er geht nie an GitHub.

### Eine Adresse, zwei Wege

Weg A (`127.0.0.1:8123`) bleibt nutzbar: Beide Adressen speichern getrennt,
jede hat ihre eigenen Welten. Wer umzieht, nimmt die Welten über
*Optionen → Daten* mit.


### Wichtig für die KI-Anbindung

`config.js` zeigt jetzt auf **`https://api.deepseek.com/v1`** – direkt, ohne
Proxy. Der Browser darf das (CORS ist offen, gemessen).

Der **API-Schlüssel wird nicht mit hochgeladen**. Er steht in den Optionen
der App und liegt im Speicher des Browsers. Jeder, der die Adresse kennt,
sieht die App – aber ohne Schlüssel kann er nichts erzeugen.

Wenn die Adresse niemand sehen soll: Bei Netlify lässt sich ein Passwort
vorschalten, bei Cloudflare Access eine Anmeldung.

---

## Weg C – Echte Android-App (APK)

Eine installierbare APK. Alle Dateien liegen **in der App**, sie braucht weder
Browser noch Server. Gebaut wird sie bei GitHub.

### Bauen lassen

1. `github.com/Draxxter66/weltenbuch-pwa` → **Actions** → *Android-APK*
2. Rechts **Run workflow** → *Run workflow* (Branch `main`)
3. Nach 6–10 Minuten ist der Lauf grün. Unten unter *Artifacts*:
   **weltenbuch-apk** herunterladen (eine ZIP mit `app-release.apk`)

### Installieren

1. ZIP entpacken, die `app-release.apk` antippen
2. Android fragt nach der Erlaubnis für „Unbekannte Quellen" → erlauben
3. Installieren

### Was die App besser kann als der Browser

**Anbieter ohne CORS.** Im Browser darf kein Skript einen fremden Server rufen,
wenn der Anbieter es nicht erlaubt — er schickt zuerst ein OPTIONS und gibt auf.
In der App geht die Anfrage über Java, dort gibt es diese Prüfung nicht.
Anbieter, die nur POST erlauben (etwa silkcompute), funktionieren deshalb
**nur in der APK**, nicht auf der Webseite.

### Der feste Signaturschlüssel

Der Bau erzeugt beim ersten Lauf einen Schlüssel (`app/keystore/weltenbuch.jks`)
und legt ihn ins Repo. Jeder weitere Bau signiert mit demselben Schlüssel.

**Warum das wichtig ist:** Ohne festen Schlüssel hätte jeder Bau eine andere
Unterschrift. Android verweigert dann das Drüberinstallieren („App wurde nicht
installiert"), du müsstest deinstallieren — und der Spielstand wäre weg. Mit
festem Schlüssel installiert die neue APK einfach über die alte, alle Welten
bleiben.

Der Schlüssel ist bewusst nicht geheim: Er schützt keine Daten vor anderen
Apps, sondern nur davor, dass ein Update die eigenen Daten verwirft.

### Updates

Jede Änderung braucht einen neuen Bau — anders als bei der Webseite, die sich
selbst aktualisiert. Der Spielstand bleibt dabei erhalten (gleiche App-Kennung
`de.draxxter66.weltenbuch`).

### Was die App nicht kann

- **Kein Selbst-Update.** Neue Fassung = neuer Bau.
- **Eigener Speicher.** Welten aus dem Browser sind nicht da; Umzug über
  *Optionen → Daten*.
- **Kein Streaming beim Schreiben.** Der Text erscheint am Stück statt
  mitzuwachsen — die Antwort ist dieselbe.

---

## Was sich am Code geändert hat

| Datei | Zweck |
|---|---|
| `manifest.webmanifest` | Name, Farben, Icons, Start im eigenen Fenster |
| `sw.js` | Service Worker: **Netz zuerst**, Rückfall auf den Speicher |
| `icons/*.png` | App-Symbole (192, 512, maskierbar, Apple) |
| `index.html` | Manifest, Icons, Registrierung des Service Workers |
| `config.js` | Direkte Anbindung an den Anbieter |

Die Icons werden erzeugt, nicht gemalt:
`node dev/make-icons.js` → `icons/`
Ansehen ohne Bildbetrachter: `node dev/icon-map.js icons/icon-512.png`

### Warum „Netz zuerst"?

Damit Änderungen an `script.js` oder `style.css` **sofort** ankommen, solange
eine Verbindung besteht. Ein reiner Speicher-Ansatz („cache first") würde
dich nach jeder Änderung mit einer alten Fassung sitzen lassen.

Anfragen an KI-Anbieter werden **nie** abgefangen – sie gehen unverändert
ins Netz. Der Service Worker fasst nur eigene Dateien an.
