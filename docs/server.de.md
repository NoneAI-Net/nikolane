# Deinen eigenen Nikolane-Server einrichten

[English](server.md) · **Deutsch** · [中文](server.zh.md) · [Funktionen](features.de.md) · [Zurück zur README](../README.de.md)

**Nikolane läuft auf deinem eigenen Computer, und nur dort liegen deine Daten.** Diese Anleitung beginnt mit einem leeren Computer und führt dich durch die Installation, die Verbindung mit deinem Tesla, das Öffnen auf dem Handy und von unterwegs, Sicherungen und Aktualisierungen. Du musst nicht programmieren können, nur Befehle in ein Terminal einfügen.

**Inhalt:** [Was du brauchst](#was-du-brauchst) · [Wähle, wie du es öffnest](#wähle-wie-du-es-öffnest) · [Schritt 1: Docker installieren](#schritt-1-docker-installieren) · [Schritt 2: Nikolane installieren](#schritt-2-nikolane-installieren) · [Schritt 3: Konto anlegen und Tesla verbinden](#schritt-3-konto-anlegen-und-tesla-verbinden) · [Dauerhaft laufen lassen](#dauerhaft-laufen-lassen) · [Auf anderen Geräten zu Hause öffnen](#auf-anderen-geräten-zu-hause-öffnen) · [Von unterwegs öffnen](#von-unterwegs-öffnen) · [Einstellungen ändern](#einstellungen-ändern) · [Sichern und wiederherstellen](#sichern-und-wiederherstellen) · [Aktualisieren](#aktualisieren) · [Wenn etwas nicht klappt](#wenn-etwas-nicht-klappt) · [Sicherheits-Check](#sicherheits-check) · [Anhalten und entfernen](#anhalten-und-entfernen)

## Was du brauchst

| Du brauchst | Hinweise |
|---|---|
| Einen Computer, der eingeschaltet bleibt | Ein Mac, ein Linux- oder Windows-Computer, ein Mini-PC oder ein gemieteter Server; Intel, AMD und ARM funktionieren. Plane etwa 1 GB freien Arbeitsspeicher und einige GB Speicherplatz ein |
| Docker mit Compose Version 2 | Kostenlos zu installieren, siehe [Schritt 1](#schritt-1-docker-installieren) |
| Ein Netzwerk, das Tesla erreicht | Ein Internetanschluss genügt. Solange du die App nicht von unterwegs öffnest, änderst du am Router nichts |
| Dein Tesla-Konto | Beim Verbinden meldest du dich einmal an |
| Die Dateien von Nikolane | Aus der [neuesten Version auf GitHub](https://github.com/NoneAI-Net/nikolane/releases/latest), siehe [Schritt 2](#schritt-2-nikolane-installieren) |

> Von Fahrten, während Nikolane angehalten ist, sind später nur die Strecke und die Änderung des Ladestands bekannt. Nimm also einen Computer, der selten ausgeschaltet wird; ein Laptop ist keine gute Wahl.

## Wähle, wie du es öffnest

Das Installationsskript fragt, wie du Nikolane öffnen möchtest. Überlege es dir vorher; du kannst es später ändern.

| Wo du es öffnen möchtest | Was dafür nötig ist | Verschlüsselt |
|---|---|---|
| Nur auf diesem Computer | Nichts | Geht nicht über das Netzwerk |
| [Handys und Computer zu Hause](#auf-anderen-geräten-zu-hause-öffnen) | Die Adresse dieses Computers im Heimnetz | Nein |
| [Unterwegs, nur auf eigenen Geräten](#mit-einem-vpn) | Ein VPN wie WireGuard oder Tailscale | Durch das VPN |
| [Überall, auch im Browser des Autos](#mit-cloudflare-tunnel) | Eine Domain, mit Cloudflare Tunnel oder einem Reverse Proxy | HTTPS |

Wenn du unsicher bist, fang nur mit diesem Computer an und öffne die App weiter, sobald alles läuft.

## Schritt 1: Docker installieren

### macOS

Installiere [Docker Desktop](https://docs.docker.com/desktop/), öffne es und warte, bis es als laufend angezeigt wird. Die folgenden Befehle gibst du im Terminal ein.

### Windows

1. Installiere WSL 2 mit einem Linux-System wie Ubuntu: Führe `wsl --install` in PowerShell als Administrator aus und starte den Computer neu.
2. Installiere [Docker Desktop](https://docs.docker.com/desktop/) und schalte in seinen Einstellungen die WSL-Integration für dieses Linux-System ein.
3. Die folgenden Befehle gibst du im Ubuntu-Fenster ein. Lege auch die Dateien von Nikolane in den Benutzerordner von Ubuntu, nicht unter `/mnt/c`.

### Linux

Installiere Docker Engine und das Compose-Plugin nach der [offiziellen Anleitung](https://docs.docker.com/engine/install/) für dein System. Erlaube dann deinem Benutzer, Docker zu verwenden, melde dich ab und wieder an:

    sudo usermod -aG docker $USER

Mitglieder dieser Gruppe haben praktisch Administratorrechte auf dem Computer, also füge nur dich selbst hinzu.

### Prüfen

Wenn keiner dieser Befehle einen Fehler zeigt, geht es weiter:

    docker info
    docker compose version

## Schritt 2: Nikolane installieren

Öffne die [neueste Version auf GitHub](https://github.com/NoneAI-Net/nikolane/releases/latest), lade unter *Assets* die Datei **Source code (zip)** herunter und entpacke sie. Oder hole die Dateien mit git, das macht spätere Aktualisierungen einfacher:

    git clone https://github.com/NoneAI-Net/nikolane.git

Gehe im Terminal in den Ordner von Nikolane, in dem `install.sh` liegt, und führe aus:

    ./install.sh

Das Skript fragt in der Sprache deines Systems. Mit Enter übernimmst du den Vorschlag in eckigen Klammern:

| Frage | So antwortest du |
|---|---|
| Zeitzone | Der Vorschlag stimmt meistens, zum Beispiel `Europe/Berlin` oder `Asia/Shanghai` |
| Port für Nikolane | Nimm den Vorschlag `14080`. Ist er belegt, schlägt das Skript den nächsten freien vor |
| Von anderen Geräten im Heimnetz öffnen? | Mit Enter nur auf diesem Computer. Für das Handy gib `j` ein und bestätige die Adresse dieses Computers |
| Öffentlicher Name | Leer lassen, wenn du ihn nicht brauchst. Sonst nur den Namen eingeben, zum Beispiel `car.example.com`, ohne `https://` |
| Was steht davor? | Erscheint nur mit einem öffentlichen Namen: `cloudflare` oder `proxy`, siehe [Von unterwegs öffnen](#von-unterwegs-öffnen) |

Der erste Start dauert einige Minuten. Danach zeigt das Skript die Adressen, die du öffnen kannst, und einen **Einrichtungscode** für den nächsten Schritt.

> Eine andere Sprache für die Fragen wählst du mit `./install.sh --lang de` (oder `en` oder `zh`).

Du kannst auch alle Einstellungen auf einmal angeben und wirst dann nichts gefragt:

    TIMEZONE=Europe/Berlin LAN_HOSTS=192.168.1.20 ./install.sh --yes

## Schritt 3: Konto anlegen und Tesla verbinden

Öffne die Adresse, die das Skript gezeigt hat, im Browser, meistens http://localhost:14080.

![Ersteinrichtung: Einrichtungscode eingeben und das Administratorkonto anlegen](images/de/setup.jpg)

1. **Konto:** Gib den Einrichtungscode ein und wähle Benutzername und Passwort. Das ist das Administratorkonto. Nimm ein langes Passwort, wenn du die App auch von unterwegs öffnest.
2. **Optionen:** Sprache, Darstellung, Einheiten und Währung. Alles lässt sich später ändern.
3. **Tesla:** Wähle die Region deines Kontos, lies und bestätige die Risiken und klicke auf **Tesla verbinden**.
4. **Fertig:** Trage die Batteriekapazität im Neuzustand ein, jetzt oder später.

![Ersteinrichtung: Quelle der Daten wählen und Tesla verbinden](images/de/setup-source.jpg)

**Für die Anmeldung bei Tesla** zeigt Nikolane einen Befehl. Füge ihn in das Terminal des Computers ein, **an dem du gerade sitzt**; das muss nicht der Server sein. Melde dich dann auf Teslas eigener Seite an und erlaube dem Browser, „Nikolane Sign-in“ zu öffnen. Die Seite schließt die Verbindung von selbst ab. Du hast zehn Minuten Zeit, danach beginnst du neu.

Für diesen Schritt brauchst du einen Computer, kein Handy, und du solltest ihn nur auf dem Server selbst oder über eine verschlüsselte Verbindung ausführen. Hat der Server keinen Bildschirm, führe dies auf einem anderen Computer aus, mit deinem Benutzernamen und deiner Adresse. Lass das Fenster offen und öffne auf diesem Computer http://localhost:14080:

    ssh -L 14080:localhost:14080 anna@192.168.1.20

Ist der [Zugriff von unterwegs](#von-unterwegs-öffnen) schon eingerichtet, geht es genauso gut über seine `https://`-Adresse.

> Die Owner API ist die Schnittstelle von Teslas eigener Handy-App. Tesla unterstützt ihre Nutzung durch andere Apps nicht; sie kann jederzeit ausfallen oder eingeschränkt werden. Mit dem Token können andere möglicherweise dein Auto steuern, also verbinde es nur in deinem eigenen Nikolane. Das Risiko trägst du selbst.

Ein schlafendes Auto wird nicht geweckt, die ersten Daten kommen also vielleicht erst, wenn es aufwacht. Fahr eine Runde, danach wartet die erste Fahrt auf dich. Wie es weitergeht, zeigt die [Funktionsübersicht](features.de.md).

## Dauerhaft laufen lassen

Nikolane startet zusammen mit Docker. Du musst nur dafür sorgen, dass der Computer und Docker laufen:

- **macOS:** Lass Docker Desktop bei der Anmeldung starten (in seinen Einstellungen) und schalte in den Systemeinstellungen den automatischen Ruhezustand aus. Nach einem Neustart startet Docker erst, wenn du dich angemeldet hast.
- **Windows:** Lass Docker Desktop ebenfalls bei der Anmeldung starten und schalte in den Energieeinstellungen den Energiesparmodus aus.
- **Linux:** Führe `sudo systemctl enable docker` aus. Dann startet es mit dem Computer, ohne dass sich jemand anmeldet.

Starte den Computer einmal neu und öffne Nikolane, um sicher zu sein, dass es von selbst wiederkommt.

## Auf anderen Geräten zu Hause öffnen

Hast du bei der Installation `j` geantwortet, ist alles eingerichtet: Öffne auf einem Handy im selben Netzwerk die Adresse, die das Skript gezeigt hat, zum Beispiel `http://192.168.1.20:14080`. Um es später zu erlauben, ändere diese zwei Zeilen in `.env`, mit der Adresse dieses Computers, und führe `./install.sh` erneut aus:

    APP_BIND=0.0.0.0
    LAN_HOSTS=192.168.1.20

- Gib diesem Computer im Router eine feste Adresse. Sonst lässt sich die App nicht mehr öffnen, wenn sich die Adresse ändert.
- Trenne mehrere Adressen oder Namen mit Kommas, zum Beispiel `192.168.1.20,nikolane.local`. Adressen, die hier fehlen, werden abgelehnt.
- **Windows:** In WSL sieht das Skript nur die interne Adresse von WSL. Trage die Adresse von Windows selbst ein; `ipconfig` zeigt sie in PowerShell. Fragt die Firewall, erlaube nur private Netzwerke.
- Die Verbindung ist unverschlüsselt, Passwörter werden im Klartext übertragen, und der Bildschirm lässt sich nicht eingeschaltet halten. Nutze es nur in einem Netzwerk, dem du vertraust.
- Unter Linux öffnet Docker den Port an Firewalls wie ufw vorbei. Ein gemieteter Server hat eine öffentliche Adresse: Verwende diese Einstellung dort nicht, sondern einen der folgenden Wege.

## Von unterwegs öffnen

**Leite Port 14080 nicht einfach am Router weiter:** Dann wäre nichts verschlüsselt. Nimm stattdessen einen dieser Wege.

### Mit einem VPN

Der einfachste und privateste Weg, wenn nur deine eigenen Geräte Zugriff brauchen, und ganz ohne Domain. Installiere WireGuard oder Tailscale auf dem Server und auf dem Handy. Richte die App dann wie für [andere Geräte zu Hause](#auf-anderen-geräten-zu-hause-öffnen) ein und trage auch die VPN-Adresse des Servers in `LAN_HOSTS` ein. Im Browser des Autos funktioniert das nicht.

### Mit Cloudflare Tunnel

Braucht keine öffentliche Adresse und keine Änderung am Router. Deine Domain muss von Cloudflare verwaltet werden.

1. Gib bei der Installation den öffentlichen Namen ein und wähle `cloudflare`. Ist Nikolane schon installiert, ändere die Zeilen in `.env` zu `PUBLIC_HOST=car.example.com` und `PROXY=cloudflare` und führe `./install.sh` aus.
2. Öffne in der Verwaltung von Cloudflare **Networking → Tunnels**, lege einen Tunnel an und füge den angezeigten Installationsbefehl auf dem Computer ein, auf dem Nikolane läuft.
3. Füge unter **Routes** dieses Tunnels eine **Published application** hinzu: Gib denselben Namen ein und als Service URL `http://localhost:14080`.
4. Öffne `https://car.example.com`. Erscheint die Anmeldeseite, bist du fertig.

Die Namen der Menüs können sich ändern; aktuell ist die [Anleitung von Cloudflare](https://developers.cloudflare.com/tunnel/get-started/). Die Verschlüsselung endet bei Cloudflare, das die Daten weiterleitet. Technisch könnte Cloudflare sie also sehen.

### Mit einem eigenen Reverse Proxy

Für einen Server mit öffentlicher Adresse oder ein Heimnetz, dessen Router die Ports 80 und 443 weiterleiten kann. Lass zuerst deine Domain auf deine öffentliche Adresse zeigen und setze `PUBLIC_HOST=car.example.com` und `PROXY=proxy`.

Am wenigsten Arbeit macht [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy), das das Zertifikat selbst holt und erneuert. Installiere es auf demselben Computer; das `Caddyfile` hat nur drei Zeilen:

    car.example.com {
        reverse_proxy 127.0.0.1:14080
    }

Wenn du schon nginx mit einem Zertifikat verwendest, ergänze dies in seinem `server`:

    location / {
        proxy_pass http://127.0.0.1:14080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 1h;
        client_max_body_size 32m;
    }

Jeder andere Proxy muss dasselbe tun: `Host` beibehalten, `X-Forwarded-Proto` setzen und die Adresse des Besuchers an `X-Forwarded-For` anhängen. `PROXY` muss angeben, was du wirklich verwendest, denn fehlgeschlagene Anmeldungen werden nach der Adresse gezählt, die der Proxy meldet.

## Einstellungen ändern

Die Einstellungen stehen in der Datei `.env` im Ordner von Nikolane. Sie ist versteckt; öffne sie mit einem Texteditor, zum Beispiel `nano .env`. Führe danach `./install.sh` erneut aus. Diesmal fragt es nichts, und deine Daten bleiben erhalten.

| Name | Wirkung |
|---|---|
| `TIMEZONE` | Gilt, wenn ein Browser keine Zeitzone nennt, und für die Namen von Sicherungen |
| `APP_PORT` | Der Port auf diesem Computer, meistens `14080` |
| `APP_BIND` | `127.0.0.1`: nur dieser Computer kann es öffnen; `0.0.0.0`: auch andere Geräte |
| `LAN_HOSTS` | Die Adressen und Namen im Heimnetz |
| `PUBLIC_HOST` | Der Name für den Zugriff von unterwegs, nur mit HTTPS |
| `PROXY` | Was davor steht: `cloudflare` oder `proxy` |
| `API_SANDBOX` | Die Sandbox der API-Dokumentation: `on`, `public` oder `off` |
| `ROUTER_URL` | Ein eigener OSRM-Routenserver; leer für den öffentlichen |

Währung, Preise, Karten und die Verbindung zu Tesla stehen nicht hier, sondern in den **Einstellungen** der App.

## Sichern und wiederherstellen

Die App macht von sich aus keine Sicherungen. Eine Sicherung enthält alle Fahrten, Orte und Konten, aber nicht die Verbindung zu Tesla.

### Sichern

Öffne in der App **Datenbank → Sichern und Wiederherstellen**, lege eine Sicherung an und lade die Datei herunter. Oder führe im Ordner von Nikolane aus:

    scripts/backup.sh

Die Datei liegt dann in `backups/`. Kopiere sie auf ein anderes Gerät, damit sie bei einem Festplattenschaden nicht mit verloren geht. Sie enthält jeden Ort, an dem du warst, also bewahre sie sicher auf.

Unter Linux kannst du täglich automatisch sichern: Führe `crontab -e` aus und ergänze diese Zeile mit deinem eigenen Pfad. Alte Sicherungen werden nie gelöscht, räume also ab und zu auf.

    0 3 * * * cd /home/anna/nikolane && scripts/backup.sh

### Wiederherstellen oder auf einen anderen Computer umziehen

Am einfachsten wählst du die Sicherungsdatei unter **Datenbank → Sichern und Wiederherstellen**. Für einen Umzug führe auf dem neuen Computer zuerst Schritt 1 und 2 aus und lege ein Konto an, stelle dann die Daten wieder her und verbinde zuletzt Tesla neu. Läuft der neue Computer, halte Nikolane auf dem alten an.

Dateien von `scripts/backup.sh` kannst du auch mit Befehlen wiederherstellen. Das **ersetzt alle aktuellen Daten**:

    docker compose stop webapp
    docker compose run --rm -T --no-deps webapp sh -c 'rm -f /data/*.db /data/*.db-wal /data/*.db-shm && tar -xz -C /data' < backups/<Datei>-app.tar.gz
    docker compose up -d webapp

## Aktualisieren

Lege zuerst eine Sicherung an und behalte die laufende Version:

    scripts/backup.sh
    docker tag "$(docker compose images -q webapp)" nikolane:previous

Hole dann die neuen Dateien: mit git durch `git pull`; mit einer ZIP-Datei, indem du die [neueste Version](https://github.com/NoneAI-Net/nikolane/releases/latest) herunterlädst, sie in denselben Ordner entpackst und `.env` und `backups/` behältst. Starte zuletzt die neue Version, die App ist dabei etwa 10 Sekunden nicht erreichbar:

    docker compose up -d --build --wait webapp

Macht die neue Version Probleme, kannst du zurück. Ersetze `nikolane:2.0.0` durch den Namen hinter `image:` in `docker-compose.yml`:

    docker tag nikolane:previous nikolane:2.0.0
    docker compose up -d --no-build --wait webapp

## Wenn etwas nicht klappt

Sieh dir zuerst den Zustand und das Protokoll an, meistens steht die Ursache dort. Führe alle diese Befehle im Ordner von Nikolane aus:

    docker compose ps
    docker compose logs --tail 50 webapp

| Was du siehst | Was hilft |
|---|---|
| `permission denied` beim Start von `install.sh` | Nimm `bash install.sh` |
| Das Skript meldet, dass Docker nicht läuft oder die Berechtigung fehlt | Starte Docker Desktop; prüfe unter Linux die Gruppe `docker` und melde dich neu an |
| Der Einrichtungscode ist weg | Führe `docker compose exec webapp node setup-code.js` aus |
| Die Seite zeigt `unknown host` | Die geöffnete Adresse ist nicht eingetragen. Ergänze sie in `LAN_HOSTS` oder `PUBLIC_HOST` und führe `./install.sh` aus |
| Auf dem Computer geht es, auf dem Handy nicht | Prüfe `APP_BIND=0.0.0.0`, ob sich die Adresse des Computers geändert hat, ob beide im selben Netzwerk sind, und die Firewall |
| Der öffentliche Name leitet endlos weiter oder zeigt `https only` | Der Proxy sendet `X-Forwarded-Proto: https` nicht |
| Die Anmeldung ist gesperrt | Zehn Fehlversuche von einer Adresse in 15 Minuten sperren sie. Versuche es nach 15 Minuten wieder |
| Passwort vergessen | Führe `docker compose exec webapp node reset-password.js <Name>` aus; es zeigt ein neues |
| „Tesla antwortet nicht“ | Prüfe die Internetverbindung des Servers; es wird von selbst erneut versucht |
| „Die Anmeldung bei Tesla gilt nicht mehr“ | Melde dich unter **Einstellungen → Tesla-Verbindung** neu an |
| Verbunden, aber keine Daten | Das Auto schläft vielleicht. Warte, bis es aufwacht, oder fahr eine Runde |

## Sicherheits-Check

- Ist die App von unterwegs erreichbar, hat jedes Konto ein langes Passwort, vor allem das des Administrators.
- Von unterwegs wird sie nur über HTTPS oder ein VPN geöffnet, und Port 14080 ist am Router nicht weitergeleitet.
- Jeder Benutzer sieht alle Daten des Autos, auch wo es steht. Lege Konten nur für Menschen an, denen du vertraust.
- `backups/` und das Volume von Docker enthalten jeden Ort, an dem du warst, das Volume auch das Tesla-Token. Gib sie niemandem.
- Aktualisiere Nikolane, Docker und das Betriebssystem regelmäßig.
- Könnte das Token in falsche Hände geraten sein, widerrufe den Zugriff in deinem Tesla-Konto unter Drittanbieter-Apps und verbinde neu.

## Anhalten und entfernen

Vorübergehend anhalten, alle Daten bleiben. Mit `docker compose up -d` startet es wieder:

    docker compose stop

Nikolane mit **allen Daten** entfernen: jede Fahrt, die Konten und die Verbindung zu Tesla. Das lässt sich nicht rückgängig machen, speichere also vorher eine Sicherung an einem anderen Ort:

    docker compose down -v
    rm .env

Danach kannst du den Ordner löschen und den Zugriff in deinem Tesla-Konto unter Drittanbieter-Apps widerrufen.
