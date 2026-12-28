# Nikolane

![Nikolane: Live-Cockpit und lokales Fahrtenbuch für Tesla](docs/brand/nikolane/banners/readme-de.png)

[English](README.md) · **Deutsch** · [中文](README.zh.md)

**Sieh, wohin die Energie deines Tesla geht, was sie kostet und wohin er dich gebracht hat, und gestalte dein eigenes Live-Cockpit.** Nikolane ist eine Web-App für Handy, Tablet und Desktop. Sie liest die Daten des Autos über eine eigene Schnittstelle direkt von Tesla und zeichnet sie auf deinem eigenen Computer auf.

„Tesla“ und verwandte Zeichen sind Marken von Tesla, Inc.

**Aktuelle Version: 2.0.0** · [Änderungen](CHANGELOG.md) (englisch)

![Cockpit mit Geschwindigkeit, Leistung, Karte und Verbrauch](docs/images/de/cockpit.jpg)

<img src="docs/images/de/routes.jpg" width="62%" alt="Alle Routen auf einer Karte"> <img src="docs/images/de/phone-cockpit.jpg" width="17%" alt="Cockpit auf dem Handy"> <img src="docs/images/de/phone-charging.jpg" width="17%" alt="Laden auf dem Handy">

Die Bilder zeigen erfundene Daten. Karten © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende.

## Eine eigene Schnittstelle zu Tesla

Version 2.0 holt ihre Daten über eine Schnittstelle zu Tesla, die von Grund auf für Nikolane geschrieben wurde. Es braucht keinen anderen Datenlogger, keine weitere Datenbank und keinen Nachrichtendienst: Ein Container erledigt alles. Zwei Wege zu Tesla nutzen dieselbe Schnittstelle, und du wählst bei der Ersteinrichtung:

- **Owner API:** sofort nutzbar, ohne Gebühren und ohne Server im Internet. **Risiko:** Tesla unterstützt sie für andere Apps nicht und kann sie jederzeit einschränken oder abschalten. Mit dem nötigen Token lässt sich möglicherweise dein Auto steuern. [Lies das, bevor du verbindest](#tesla-verbinden).
- **Fleet API:** Teslas offizielle Schnittstelle für andere Apps. Der Aufbau ist darauf vorbereitet; **sie ist noch nicht wählbar**.

## Was es kann

- **[Live-Cockpit](docs/features.de.md#cockpit-die-live-anzeige):** Tempo, Abgabe und Rekuperation, Verbrauch, Karte und Ladestand am Ziel
- **[Dein eigenes Design](docs/features.de.md#gestalte-dein-eigenes-cockpit):** 24 Arten von Widgets in 145 Stilen; dein Layout ist auf allen deinen Geräten
- **[Fahrten](docs/features.de.md#fahrten-jede-strecke-aufgezeichnet)** mit Route und Geschwindigkeitskurve, und **[alle Routen auf einer Karte](docs/features.de.md#statistik-alle-routen-auf-einer-karte)**
- **[Parken](docs/features.de.md#parken-wohin-ging-die-energie):** Energieverlust an jedem Ort und wie lange der Wächter-Modus an war
- **[Laden](docs/features.de.md#laden-jede-kwh-jeder-cent):** Kosten, Preis und Leistungskurve, berechnet mit deinem Strompreis
- **[Datenbankverwaltung](docs/features.de.md#datenbankverwaltung):** ansehen, abfragen, sichern, wiederherstellen, importieren und exportieren
- **Ganz deins:** mehrere Benutzer, Deutsch, Englisch und Chinesisch, metrisch oder imperial, hell oder dunkel, kein Tracking

**[Alle Funktionen mit Bildern und Anleitung →](docs/features.de.md)**

## Installation

Neu bei Docker, oder du möchtest die App auf dem Handy oder von unterwegs öffnen? **[Deinen eigenen Nikolane-Server einrichten](docs/server.de.md)** erklärt alles Schritt für Schritt. Kurz gefasst:

Du brauchst Docker mit Compose auf macOS, Linux oder Windows (WSL) und etwa 1 GB freien Arbeitsspeicher. In diesem Ordner:

    ./install.sh

Das Skript fragt nach Zeitzone, Port und danach, wie du die App öffnen willst, und startet sie. Am Ende zeigt es einen **Einrichtungscode**. Öffne http://localhost:14080, gib den Code ein und lege dein Konto an. Die folgenden Seiten helfen dir, deinen Tesla zu verbinden.

**Die Aufzeichnung beginnt, sobald Nikolane verbunden ist.** Es muss durchgehend laufen: Von einer verpassten Fahrt sind später nur Strecke und Ladestand bekannt.

- Ist Port 14080 belegt, schlägt das Skript den nächsten freien vor.
- Einrichtungscode verloren: `docker compose exec webapp node setup-code.js`
- Einstellungen stehen in `.env`; nach einer Änderung `./install.sh` erneut ausführen. `.env.example` erklärt sie, `./install.sh --help` zeigt die Optionen.

## Tesla verbinden

Bei der Ersteinrichtung oder später unter *Einstellungen → Tesla-Verbindung* wählst du, woher die Daten kommen:

| | Owner API | Fleet API |
|---|---|---|
| Stand in Nikolane | verfügbar | **noch nicht verfügbar** |
| Von Tesla für andere Apps angeboten | nein | ja |
| Braucht | eine Anmeldung mit deinem Tesla-Konto | eine Tesla-Entwickler-App, eine Domain und einen öffentlichen Server |
| Kosten | keine | nach Nutzung, mit monatlichem Rabatt |

Für die Owner API:

1. Öffne Nikolane auf einem Computer, wähle die Region deines Tesla-Kontos (Festlandchina oder außerhalb) und drücke *Tesla verbinden*.
2. Nikolane zeigt einen Befehl für macOS, Windows oder Linux. Füge ihn im Terminal des Computers ein, an dem du sitzt; das muss nicht der sein, auf dem Nikolane läuft.
3. Melde dich auf Teslas Seite an und erlaube dem Browser, *Nikolane Sign-in* zu öffnen. Danach kommst du automatisch zu Nikolane zurück, und es ist verbunden.

Der Befehl holt ein kurzes Skript aus deinem eigenen Nikolane, das du vorher lesen kannst. Nach der Anmeldung öffnet Tesla eine Adresse, die für seine Handy-App gedacht ist; höchstens zehn Minuten lang nimmt das Skript sie an und gibt sie an die Seite weiter. Es sieht weder Passwort noch Token, braucht keine Administratorrechte und entfernt sich selbst.

Es gibt zwei andere Wege: die Adresse nach der Anmeldung einfügen, solange Tesla diese Seite noch anbietet, oder ein vorhandenes Refresh-Token eingeben.

**Bitte zuerst lesen.** Die Owner API ist die Schnittstelle von Teslas eigener Handy-App. Tesla unterstützt ihre Nutzung durch andere Apps nicht: Sie kann jederzeit ausfallen, und Tesla kann den Zugriff einschränken. Wer das Token hat, kann möglicherweise dein Auto steuern. Bewahre es also auf wie einen Autoschlüssel. Du nutzt es auf eigenes Risiko. Nikolane liest nur: Es sendet keine Befehle und weckt das Auto nie, und es macht Pausen, wenn nichts geschieht, damit das Auto einschlafen kann.

Du kannst den Zugriff jederzeit in deinem Tesla-Konto unter Drittanbieter-Apps widerrufen.

## Sicherheit

- Das Refresh-Token liegt verschlüsselt im Volume der App, wird nie wieder angezeigt und ist in keiner Sicherung. Der Schlüssel liegt im selben Volume. Wer das ganze Volume lesen kann, kann also auch das Token lesen.
- Verbinde nur dein eigenes Nikolane, auf dem Computer selbst oder über HTTPS, nie in einer fremden Installation.
- **Aus dem Internet:** Stelle Cloudflare Tunnel (`PROXY=cloudflare`) oder einen anderen Reverse Proxy (`PROXY=proxy`) mit HTTPS vor Port 14080 und setze `PUBLIC_HOST`. Ein anderer Proxy muss den `Host`-Header beibehalten, `X-Forwarded-Proto` setzen und den Besucher an `X-Forwarded-For` anhängen. Wähle, was wirklich davorsteht: Fehlversuche werden nach der gemeldeten Adresse gezählt.
- **Im Heimnetz:** Das Skript kann die App für andere Geräte über einfaches HTTP öffnen. Passwörter werden dann unverschlüsselt übertragen, das Wachhalten des Bildschirms funktioniert nicht, und Docker öffnet den Port auch bei aktiver Firewall wie ufw. Wer in diesem Netz auch deinen öffentlichen Namen kennt, kann die Grenze für Fehlversuche umgehen. Nutze das nicht in einem Netz, dem du nicht vertraust.
- `docker compose down -v` löscht alle Daten.

## Orte, Preise und Batterie

Tesla liefert keine Adressen und keine Preise. Unter *Einstellungen → Orte und Preise* kann ein Administrator Orte benennen und ihnen einen Strompreis geben; die Batteriekapazität im Neuzustand steht unter *Einstellungen → Währung und Akku*. *Adressen nachschlagen* ist zunächst aus; eingeschaltet werden die Koordinaten von Fahrten und Parkplätzen an den Dienst [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) von OpenStreetMap gesendet.

## Karten

Dein Browser lädt die Kartenbilder direkt vom Anbieter, der dadurch den betrachteten Ausschnitt sieht. Zur Wahl stehen OpenStreetMap (Standard), OpenTopoMap, Google (mit eigenem Schlüssel) und Esri, das ausgeschaltet ist, bis der Administrator es erlaubt. Für die Einhaltung der Nutzungsbedingungen bist du selbst verantwortlich.

Das Auto nennt sein Ziel, aber nicht seine Route. Schaltet ein Administrator *Einstellungen → Karten → Navigationsroute* ein, zeichnet das Cockpit den Weg dorthin: Solange ein Cockpit offen ist und das Auto navigiert, sendet der Server Position und Ziel an den öffentlichen Routendienst von [OSRM](https://project-osrm.org). Sollen sie zu Hause bleiben, betreibe einen eigenen OSRM-Server und setze `ROUTER_URL` in `.env`.

## Sichern und Wiederherstellen

Die Daten lassen sich auf der Seite **Datenbank** sichern und wiederherstellen oder mit einem Skript, das die Aufzeichnung des Autos, Orte, Konten und Layouts in `backups/` sichert:

    scripts/backup.sh

Die Verbindung zu Tesla gehört nicht zur Sicherung. So stellst du eine Datei des Skripts wieder her (die aktuellen Daten werden überschrieben):

    docker compose stop webapp
    docker compose run --rm -T --no-deps webapp sh -c 'rm -f /data/*.db /data/*.db-wal /data/*.db-shm && tar -xz -C /data' < backups/<Datei>-app.tar.gz
    docker compose up -d webapp

Auf einem anderen Computer führst du vorher einmal `./install.sh` aus und verbindest dich danach neu mit Tesla.

## Aktualisieren

Gehe in diesem Ordner der Reihe nach vor: sichern, die laufende Version aufheben, die neuen Dateien holen, dann die neue Version bauen und starten.

    scripts/backup.sh
    docker tag "$(docker compose images -q webapp)" nikolane:previous
    docker compose up -d --build --wait webapp

Die App ist etwa 10 Sekunden nicht erreichbar; Daten, Konten, Layouts und die Verbindung bleiben erhalten. Der letzte Befehl endet, sobald die App bereit ist. Falls etwas nicht stimmt, geht es so zur vorherigen Version zurück:

    docker tag nikolane:previous nikolane:2.0.0
    docker compose up -d --no-build --wait webapp

`nikolane:2.0.0` ist der Name hinter `image:` in der Compose-Datei; nimm den, der dort steht. Startet die App nicht, sieh mit `docker compose logs webapp` nach.

Um ganz neu anzufangen, lösche `.env` und alle Daten: `docker compose down -v && rm .env`. Das lässt sich nicht rückgängig machen.

## Mehr

- [Funktionen](docs/features.de.md): jede Seite mit Bildern und Anleitung (in der App unter `/help`)
- [Eigenen Server einrichten](docs/server.de.md): von der Installation von Docker bis zu Sicherungen und Hilfe bei Problemen (in der App unter `/help?guide=server`)
- [Wie es funktioniert](docs/how-it-works.md) (englisch)
- Für Entwickler: Unter `/docs` beschreibt die App ihre Schnittstelle, mit einem Sandkasten zum Ausprobieren und einer OpenAPI-Datei unter `/api/openapi.json`. Beides ist ohne Anmeldung lesbar und enthält keine deiner Daten
- [Sicherheit](SECURITY.md) · [Mitmachen](CONTRIBUTING.md) · [Name und Logo](TRADEMARKS.md) · [Änderungen](CHANGELOG.md) (englisch)
- Passwort vergessen: `docker compose exec webapp node reset-password.js <Name>`

## Lizenz

Copyright (C) 2026 Nikolane. Lizenziert unter der [GNU Affero General Public License, Version 3 oder neuer](LICENSE) (AGPL-3.0-or-later). Kurz gefasst, maßgeblich ist der Lizenztext:

- Du darfst Nikolane benutzen, ändern und weitergeben, auch kommerziell. Wer es nur für sich betreibt, hat keine Pflichten.
- Gibst du Nikolane weiter, geändert oder nicht, musst du auch den Quellcode unter der AGPL bereitstellen.
- Benutzen andere deine **geänderte** Version über ein Netzwerk, musst du ihnen deren Quellcode anbieten.
- Es gibt keine Gewährleistung.

Name und Logo sind davon nicht erfasst: siehe [Name und Logo](TRADEMARKS.md) (englisch). Apps für Handys sind eigene Projekte mit eigenen Bedingungen und nicht Teil dieses Repositorys.

Die Seiten enthalten [Leaflet](https://leafletjs.com) (BSD-2-Clause) und einige Material-Icons (Apache-2.0), siehe `web/public/licenses.txt`.
