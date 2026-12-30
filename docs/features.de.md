# Nikolane 2.0: Funktionen und Anleitung

[English](features.md) · **Deutsch** · [中文](features.zh.md) · [Zurück zur README](../README.de.md)

**Dein Tesla erzeugt jeden Tag Daten. Nikolane macht daraus Bilder, die du auf einen Blick verstehst, und behält sie auf deinem eigenen Computer.**

Unterwegs ist es ein Live-Cockpit, das du selbst gestaltest. Nach dem Parken zeigt es, wohin die Energie ging, was sie gekostet hat und welche Straßen du gefahren bist. Handy, Tablet und Desktop öffnen dieselbe Adresse.

![Das Cockpit während der Fahrt: Tempo, Leistung, Navigation, Karte und Verbrauch](images/de/cockpit.jpg)

| Du willst wissen | Öffne |
|---|---|
| Wie schnell, mit wie viel Leistung, und wie voll ist der Akku am Ziel? | [Cockpit](#cockpit-die-live-anzeige) |
| Was verbraucht ein Tag im Büro mit Wächter-Modus? | [Parken](#parken-wohin-ging-die-energie) |
| Was hat das Laden zu Hause gekostet, was am Supercharger? | [Laden](#laden-jede-kwh-jeder-cent) |
| Warum war der Verbrauch am letzten Wochenende so hoch? | [Fahrten](#fahrten-jede-strecke-aufgezeichnet) |
| Wie weit bin ich diesen Monat gefahren, und wohin? | [Statistik](#statistik-alle-routen-auf-einer-karte) |
| Wie viel Kapazität hat die Batterie verloren? | [Statistik](#statistik-alle-routen-auf-einer-karte) |

> Die Bilder zeigen erfundene Daten. Karten © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende.

**Inhalt:** [Anmelden und Hilfe](#anmelden-und-hilfe) · [Cockpit](#cockpit-die-live-anzeige) · [Eigenes Cockpit](#gestalte-dein-eigenes-cockpit) · [Fahrzeug](#fahrzeug-alles-auf-einen-blick) · [Fahrten](#fahrten-jede-strecke-aufgezeichnet) · [Parken](#parken-wohin-ging-die-energie) · [Laden](#laden-jede-kwh-jeder-cent) · [Statistik](#statistik-alle-routen-auf-einer-karte) · [Zeitraum](#zeitraum-wählen) · [Orte und Preise](#orte-und-preise) · [Einstellungen](#so-wie-du-es-magst) · [Benutzer](#benutzer) · [Datenbank](#datenbankverwaltung) · [Handy, Tablet, Desktop](#handy-tablet-und-desktop) · [Konten und Datenschutz](#konten-und-datenschutz) · [Loslegen](#loslegen) · [Grenzen von 2.0](#grenzen-von-20)

## Anmelden und Hilfe

![Die Anmeldeseite: Name, Passwort, Sprache und Darstellung](images/de/login.jpg)

**So geht's**

1. Öffne die Adresse deines Nikolane im Browser, gib Benutzername und Passwort ein und tippe auf **Anmelden**. Das Auge neben dem Passwort zeigt, was du eingegeben hast.
2. Darstellung und Sprache findest du oben rechts, schon vor dem Anmelden.
3. **Hilfe** öffnet diese Anleitung jederzeit, auch ohne Anmeldung. Nach dem Anmelden steht sie ganz unten im Menü links, auf dem Handy ist es das Fragezeichen oben rechts auf der Fahrzeugseite. Die Anleitung öffnet sich in einem neuen Tab und unterbricht nichts.

Passwort vergessen? Ein Administrator kann unter [Benutzer](#benutzer) ein neues setzen.

## Cockpit: die Live-Anzeige

Das Auto fährt, und die Anzeige fährt mit: Tempo, Abgabe und Rekuperation, momentaner Verbrauch, Höhe, Steigung, Richtung, Reifendruck, Innen- und Außentemperatur. Läuft im Auto die Navigation, siehst du auch Ziel, Reststrecke, Ankunftszeit und **den Ladestand am Ziel**.

- **Zwei Farben für die Leistung:** Grün ist Rekuperation, Orange ist Abgabe.
- **Die Verbrauchskurve dieser Fahrt** neben deinem Gesamtdurchschnitt zeigt sofort, ob du sparsam unterwegs bist.
- **Die Karte folgt dem Auto** und zeichnet die gefahrene Strecke. Erlaubt es ein Administrator unter *Einstellungen → Karten → Navigationsroute*, zeigt sie auch den Weg zum Ziel; er kann von der Route im Auto abweichen. Der Schalter gilt nur für die Web-App; die Apps haben einen eigenen.
- Beim Parken zeigt es die letzte Fahrt.
- **Beim Laden öffnet sich die Ladeanzeige von selbst**, wenn ein Standardlayout in Verwendung ist: ein gläsernes Auto, darin der Akku, grün gefüllt bis zum Ladestand, und die Energie, die hineinfließt, schneller bei mehr Leistung. Blau ist AC, Violett DC, Rot ein Tesla Supercharger. Dazu kommen Leistung, Restzeit, geladene Energie und Reichweite, Spannung, Strom, Kosten und die Kurven von Leistung und Akku. Die Blitz-Taste oben wechselt zwischen Anzeige und Layout, auch in einem eigenen Layout; dort lässt sich die Anzeige als Stil des Widgets „Laden“ hinzufügen.

<img src="images/de/phone-cockpit.jpg" width="32%" alt="Cockpit auf dem Handy, alles auf einem Bildschirm">

Auf dem Handy passt alles auf einen Bildschirm, ganz ohne Scrollen.

**So geht's**

1. Wähle **Cockpit** im Menü. Der grüne Punkt oben rechts bedeutet: Live-Daten sind verbunden.
2. Tippe oben rechts auf die Vollbild-Taste, ideal für Handy oder Tablet in einer Halterung. Im Vollbild bleibt der Bildschirm an (dafür ist HTTPS nötig, oder du öffnest die App auf dem Computer, auf dem sie läuft).
3. Auf der Karte zoomst du mit `+` und `−`. Die Ebenen-Taste wechselt zwischen Dunkel, Standard, Satellit und Gelände. Hast du die Karte verschoben, holt die Positionstaste das Auto zurück in die Mitte und folgt ihm wieder. Die Vollbild-Taste auf der Karte vergrößert nur die Karte.

> Achte beim Fahren auf die Straße. Ändere Einstellungen nur im Stand.

## Gestalte dein eigenes Cockpit

Es gibt zwei Standardlayouts; die Layout-Taste oben rechts wechselt zwischen ihnen: **Detailliert** zeigt alle Fahrdaten auf einem Bildschirm, **Einfach** nur Geschwindigkeit, Leistung, Akku, Ziel und Karte.

Keines gefällt dir? Dann baue dein eigenes. **24 Arten von Widgets, 146 Stile und 6 Farben** ergeben eine Anzeige, die ganz deine ist. Hier ein anderes Layout mit denselben Daten:

![Ein eigenes Layout: Sportinstrumente, Höhe, Reifenringe, 24-Stunden-Status und Batteriezustand](images/de/cockpit-own.jpg)

![Ein Layout bearbeiten: Stil, Farbe und Größe wählen](images/de/editor.jpg)

Neben Tempo, Leistung und Karte gibt es Wächter-Modus, Ladedetails, Türen und Fenster, Innenraum, Parkverluste, heute und diese Woche, Auto und Software, Batteriezustand, das letzte Laden, einen 24-Stunden-Status und mehr. Jede Art hat 5 bis 8 Stile, und du siehst vor dem Hinzufügen eine Vorschau.

![Die Widget-Auswahl mit einer Vorschau für jedes Widget](images/de/widgets.jpg)

**So geht's**

1. Tippe im Cockpit oben rechts auf die Layout-Taste und wähle **Dieses Layout ändern** oder **Neues leeres Layout**. Die Standardlayouts bleiben unverändert; du bearbeitest eine Kopie. Eine Kopie von „Einfach“ besteht aus den ähnlichsten Widgets und sieht etwas anders aus.
2. Tippe auf **Widget hinzufügen** und suche eines aus.
3. Wähle ein Widget, um Stil und Farbe zu ändern. Ziehe es, um es zu verschieben; ziehe an einem blauen Punkt für die Größe.
4. Wechsle zwischen **Großer Bildschirm**, **Hochkant** und **Handy quer**, um jeden einzeln anzuordnen. Was du nicht anfasst, wird automatisch angeordnet.
5. Gib einen Namen ein und tippe auf **Speichern**. Jeder Schritt lässt sich rückgängig machen, und du kannst jederzeit mit dem Layout „Detailliert“ neu beginnen.

Du kannst mehrere Layouts speichern. **Das gewählte oder gespeicherte Layout erscheint auf allen Geräten mit demselben Konto**: Gestalte es am Schreibtisch, und im Auto ist es schon da. Mit eigenem Konto hat jeder in der Familie sein eigenes Cockpit.

<img src="images/de/phone-cockpit-own.jpg" width="32%" alt="Dasselbe Layout auf dem Handy im Hochformat">

## Fahrzeug: alles auf einen Blick

![Die Fahrzeugseite: Ladestand, Reichweite, Standort, letzte Fahrt](images/de/car.jpg)

Die erste Seite nach dem Öffnen: Ladestand, geschätzte Reichweite, wo das Auto steht und wie lange schon, die letzte Fahrt, Temperaturen, Kilometerstand, Softwareversion und Reifendruck. Während der Fahrt zeigt sie Tempo, Leistung und die Strecke dieser Fahrt, beim Laden Leistung, geladene Energie, geladene Reichweite und geschätzte Kosten.

**Letzte 24 Stunden** ist eine Linie von gestern um diese Zeit bis jetzt. Ihre Farben zeigen, wann das Auto fuhr, lud, online war, schlief oder offline war; darunter steht, wie lange jeweils. Mit der Maus auf einem Abschnitt siehst du seine Uhrzeiten. Wo die Linie leer ist, wurde nichts aufgezeichnet. Im Cockpit gibt es dasselbe als Widget.

Die Zeile **Server** zeigt den letzten Abgleich; ein Tipp darauf zeigt, von wann der letzte Messwert ist. Ein schlafendes Auto sendet nichts Neues, das ist normal.

**So geht's:** Tippe auf *Letzte Fahrt* für die Details. **In Karten öffnen** unter der Karte führt dich mit der Karten-App deines Handys zurück zum Auto.

## Fahrten: jede Strecke aufgezeichnet

![Die Seite Fahrten: Liste, Route und Werte](images/de/drives.jpg)

Jede Fahrt wird aufgezeichnet, ohne dass du etwas drücken musst. Oben steht der Zeitraum im Überblick: Strecke, Zahl der Fahrten, Fahrzeit, Durchschnittsverbrauch und Energie; **Alle Werte** ergänzt Durchschnittstempo, Höchsttempo und die längste Fahrt. Die Liste ist nach Tagen geordnet, jeweils mit Zahl der Fahrten und Gesamtstrecke.

Öffne eine Fahrt für Strecke, Verbrauch, Dauer, Energie, Durchschnittstempo, Ladestand und Kilometerstand vorher und nachher, dann die Route auf der Karte und die Kurven von Verbrauch, Geschwindigkeit, Höhe und Temperatur (innen und außen). Die gestrichelte Linie in der Verbrauchskurve bedeutet **100 % Effizienz**: Ein gefahrener Kilometer kostet genau einen Kilometer der angezeigten Reichweite.

**Kurze Stopps beenden die Fahrt nicht.** Schaltest du zum Abholen oder Abladen auf P und fährst innerhalb von 5 Minuten weiter, zählen beide Teile als eine Fahrt. Strecke und Energie werden addiert, die Dauer ist die reine Fahrzeit, und die Stopps stehen extra da, auf der Karte mit einem **P**. Wurde dazwischen geladen, bleiben es immer zwei Fahrten. Ein kurzer Weg hin und zurück mit einem kurzen Stopp erscheint deshalb als eine Fahrt von zu Hause nach zu Hause. Administratoren wählen unter **Datenbank → Aufzeichnung** 2, 5, 10 oder 15 Minuten oder schalten es aus.

**So geht's**

1. Wähle **Fahrten** im Menü und oben den Zeitraum.
2. Tippe auf eine Fahrt. Auf großen Bildschirmen erscheinen die Details daneben, auf dem Handy als neue Seite.
3. **Lange Listen sind in Seiten geteilt.** Am Computer führen die Tasten unter der Liste zur ersten, vorherigen, nächsten und letzten Seite, oder du gibst eine Seitenzahl ein und drückst Enter. Auf Handys, Tablets und anderen Touchscreens scrollst du einfach weiter: Die nächsten Einträge laden von selbst. So funktionieren alle Listen der App.
4. Fahre mit Maus oder Finger über eine Kurve, um Wert und Uhrzeit in diesem Moment abzulesen; auch die Pfeiltasten gehen. Der Moment bleibt, wenn du zwischen Verbrauch, Tempo, Höhe und Temperatur wechselst, und die Strecke zeigt, wo das Auto war. Die Achse zeigt die Minuten seit dem Beginn und die Uhrzeit.
5. **In Google Maps öffnen** unter den Werten zeigt dort die ganze Fahrt. Google nimmt nur wenige Punkte unterwegs an (neun, im Browser von Handy oder Tablet drei) und berechnet die Route dazwischen selbst, sie kann also von der echten abweichen. Start, Ziel und diese Punkte gehen an Google, wenn du darauf tippst.
6. **Strecke exportieren** oben auf der Seite speichert jede aufgezeichnete Position in einer Datei, wahlweise als KML oder GPX. Um sie auf einer Google-Karte zu sehen, melde dich am Computer bei [Google My Maps](https://www.google.com/mymaps) an, erstelle eine Karte, wähle *Importieren* und dann die KML-Datei. Auch Google Earth öffnet KML. GPX enthält zusätzlich Zeiten und Höhen, für andere Karten- und Sportprogramme.

<img src="images/de/phone-drive.jpg" width="32%" alt="Details einer Fahrt auf dem Handy">

## Parken: wohin ging die Energie?

![Die Seite Parken: Dauer, Verlust und Wächter-Modus jedes Parkvorgangs](images/de/parking.jpg)

Auch ein geparktes Auto braucht Energie. Hier siehst du, wie viel und warum. Oben stehen Standverlust, Verlust pro Tag, Parkzeit und wie lange der Wächter-Modus an war; **Alle Werte** ergänzt den Verlust als Reichweite und in Prozent, die Zahl der Orte und Parkvorgänge, die durchschnittliche Leistung und die Schlafzeit.

Jeder Parkvorgang zeigt **den Verlust in kWh und Reichweite**, die Dauer, die durchschnittliche Leistung, den Ladestand als Balken, die Schlafzeit und **wie lange und wann der Wächter-Modus an war**. Der Wächter-Modus zählt nur, wo er erfasst wurde; fehlt ein Teil, sagt die Seite, wie viel bekannt ist.

Jeder Ort hat eine Nummer auf der Karte, sein Name steht daneben. Tippe auf die Nummer oder den Namen: Die Karte geht dorthin und zeigt, wie lange du dort insgesamt geparkt und wie viel Energie das gekostet hat, **und die Liste enthält nur noch die Parkvorgänge an diesem Ort**. Das beantwortet Fragen wie: „Wie viel braucht der Wächter-Modus an einem Tag im Büro?“

Parken und Laden sind gleich aufgebaut. Wähle auf einem großen Bildschirm einen Eintrag in der Liste: Rechts erscheinen die Details, und die Karte darunter geht zu seinem Ort. Wählst du ihn noch einmal oder tippst auf **Alle Orte** oder eine leere Stelle der Karte, sind wieder alle Orte zu sehen. Auf dem Handy steht die Karte über der Liste, und die Details haben eine eigene Seite; dort zeigt **Karte ansehen** die genaue Position.

**So geht's**

1. Wähle **Parken** im Menü und den Zeitraum.
2. Tippe auf einen Parkvorgang für Details und die Temperaturen innen und außen. Ein schlafendes Auto sendet keine; dort ist die Kurve unterbrochen. Auf dem Handy klappst du die Liste zuerst mit **Parkvorgänge anzeigen** auf.
3. Tippe auf **Verluste ohne Ladezeiten**, um die gezählte Zeit zu sehen. Wurde beim Parken geladen, öffnet ein Tipp auf diese Zeile den Ladevorgang.
4. Tippe auf eine Nummer in der Karte oder den Namen eines Ortes für seine Summe und seine Parkvorgänge; **Alle Orte** hebt die Auswahl auf. **Mehr laden** zeigt weitere Orte.

## Laden: jede kWh, jeder Cent

![Die Seite Laden: Liste, Kosten, Preis und Karte](images/de/charging.jpg)

Jeder Ladevorgang zeigt Kosten, geladene Energie, geladene Reichweite, Preis, Dauer, maximale Leistung, Ladestand, **die Ladekurve** und die Kurven von Ladestand und Temperatur, mit Kennzeichnung von AC und DC. Das Symbol zeigt die Ladesäule: ein Stecker für AC, ein schneller Blitz für DC und eine Säule für einen Tesla Supercharger. Oben stehen bekannte Kosten, geladene Energie, geladene Reichweite, Durchschnittspreis, Ladezeit und höchste Leistung; **Alle Werte** ergänzt die Zahl der Ladevorgänge, den DC-Anteil und die Ladeeffizienz. Ein laufender Ladevorgang steht als erster in der Liste, seine Werte laufen mit.

Eine Karte zeigt alle Orte, an denen geladen wurde. Tippe auf eine Nummer oder einen Namen für die Summe dieses Ortes und die Ladevorgänge dort, genau wie auf der Seite [Parken](#parken-wohin-ging-die-energie).

Trage den Preis zu Hause einmal ein, und die Kosten jedes Ladevorgangs werden von da an berechnet. Frühere Ladevorgänge dort ohne Kosten werden ergänzt. Für das Laden an allen anderen Stellen kannst du einen Standardpreis festlegen; 0 bedeutet kostenlos.

**So geht's**

1. Trage unter [Orte und Preise](#orte-und-preise) einen Preis ein.
2. Wähle **Laden** im Menü und tippe auf einen Ladevorgang.
3. Wo die Preise schwanken, etwa am Supercharger, kann ein Administrator auf **Kosten eintragen** oder **Kosten ändern** tippen und den Rechnungsbetrag eingeben.
4. Fehlen bei manchen Ladevorgängen die Kosten, steht das oben, zum Beispiel „3/5 Ladevorgänge mit Preis“. Tippe darauf, und die Liste zeigt nur die ohne Preis, damit du sie nacheinander ergänzen kannst.

<img src="images/de/phone-charging.jpg" width="32%" alt="Details eines Ladevorgangs auf dem Handy">

## Statistik: alle Routen auf einer Karte

![Die Statistik: Strecke, Energie, Kosten, Diagramm und Batteriezustand](images/de/statistics.jpg)

Auf den ersten Blick: Strecke, Fahrzeit, ein Balkendiagramm, Durchschnittsverbrauch und Fahrenergie, daneben Energie, Reichweite und Kosten des Ladens. Die Ladekarte führt zur Seite Laden; fehlen bei manchen Ladevorgängen die Kosten, kannst du sie dort aufklappen und öffnen. **Alle Werte** ergänzt Dauer und Zahl der Ladevorgänge, Parkzeit und Zahl der Parkvorgänge, Energieverlust beim Parken und Wächter-Modus. Der **Batteriezustand** zeigt die Reichweite bei vollem Akku. Trägst du die Kapazität im Neuzustand ein, siehst du nach einigen Ladevorgängen auch den Vergleich zu neu.

Weiter unten liegen **alle Fahrten des Zeitraums auf einer Karte**, jede mit eigener Nummer:

![Die Routen: Jede Fahrt hat eine Nummer und zeigt ihre Details](images/de/routes.jpg)

Darunter zeigt eine zweite Karte **alle Ladeorte** desselben Zeitraums. Je größer der Kreis, desto mehr Energie:

![Die Ladeorte mit Energie und Kosten und den Details eines Ortes](images/de/spots.jpg)

**So geht's**

1. Wähle **Statistik** im Menü. Sie beginnt mit dieser Woche; andere Zeiträume stehen unter [Zeitraum wählen](#zeitraum-wählen).
2. Zeige auf eine Route, eine Nummer oder eine Zeile der Liste, um die Details zu sehen. Auf dem Handy tippst du darauf.
3. **Fahrt öffnen** führt zur vollständigen Seite der Fahrt.
4. Zeige auf der Karte der Ladeorte auf einen Ort oder seine Zeile, um Energie, geladene Reichweite, Kosten, Durchschnittspreis, Zeit, höchste Leistung und Gleichstromanteil zu sehen. Ein Klick hält die Details offen und listet die letzten Ladevorgänge auf, die du öffnen kannst.
5. Die **Parkkarte** am Ende funktioniert genauso: Je größer der Kreis, desto länger stand das Auto dort. Ein Klick listet die letzten Parkvorgänge auf.

Sehr lange Zeiträume: Die Zahlen und Balken zählen immer alles, aber jede Karte und ihre Liste zeigen höchstens die neuesten 1.000 Fahrten, die 500 Ladeorte mit der meisten Energie und die 500 Parkorte mit der längsten Zeit. Ein Hinweis über der Karte sagt das. Für frühere Routen wähle einen kürzeren Zeitraum.

## Zeitraum wählen

![Die Datumsauswahl mit einem Zeitraum](images/de/dates.jpg)

Fahrten, Parken, Laden und Statistik wählen ihren Zeitraum auf dieselbe Weise, und was du auf einer Seite wählst, gilt auch auf den anderen.

**So geht's**

1. Tippe auf eine der Tasten unter oder neben dem Titel. Große Bildschirme haben **Tag**, **7 Tage**, **Woche**, **Monat**, **Jahr**, **Alle** und **Zeitraum**, Handys zeigen die häufigsten.
2. Ein Tipp auf das Datum neben dem Titel öffnet den Kalender: Wähle den ersten Tag, den letzten Tag und **Übernehmen**. Auf dem Handy bietet der Kalender auch **Tag**, **Jahr** und **Alle**.
3. Ein Tipp auf den Monatsnamen springt zu einem anderen Monat.
4. Bei **Tag** blätterst du mit **Tag davor** und **Tag danach**.

**Excel-Export**

Die Taste **Excel-Export** neben dem Datum (auf dem Handy nur ihr Pfeil) speichert alles aus dem gewählten Zeitraum als `.xlsx`-Datei, in deiner Sprache, deinen Einheiten und deiner Zeitzone. Ein auf der Karte gewählter Ort schränkt sie nicht ein.

- **Fahrten, Parken, Laden:** ein Blatt mit den Kennzahlen des Zeitraums und eines mit jedem Eintrag. Fahrten enthalten die Koordinaten von Start und Ziel, Aufenthalte und Ladevorgänge die ihres Ortes.
- **Statistik:** die Kennzahlen, die Strecke je Balken, alle Fahrten sowie die Lade- und Parkorte (wie auf den Karten höchstens je 500).

## Orte und Preise

![Einen Ort bearbeiten: Name, Umkreis und Preis](images/de/place.jpg)

Aus „Unbekannter Ort“ werden „Zuhause“ und „Büro“. Ein Ort hat Namen, Umkreis, Preis pro kWh und eine feste Gebühr pro Ladevorgang.

**So geht's (Administratoren)**

1. Öffne **Einstellungen → Orte und Preise** und tippe auf **Ort hinzufügen**.
2. Wähle die Stelle auf der Karte, trage Name, Umkreis und Preis ein und speichere. Auch frühere Fahrten und Parkvorgänge zeigen sofort den neuen Namen.
3. Der **Standardpreis** gilt für Ladevorgänge außerhalb aller deiner Orte. 0 bedeutet kostenlos, leer bedeutet, dass keine Kosten berechnet werden. Änderst du ihn später, bleiben schon berechnete Kosten unverändert.
4. Willst du nicht jeden Ort benennen, schalte **Adressen nachschlagen** ein, hier oder bei der Ersteinrichtung; auch *Einstellungen → Karten* führt dorthin. Es ist zunächst aus, weil dabei die Koordinaten von Fahrten und Parkvorgängen an den Adressdienst von OpenStreetMap gesendet werden.

## So, wie du es magst

![Die Einstellungen: Sprache, Einheiten, Modell und Farbe](images/de/settings.jpg)

- **Fahrzeugbild:** Model 3, Y, S, X und Cybertruck in ihren verschiedenen Baujahren, in den Farben von Tesla oder deiner eigenen. Das Auto von oben im Cockpit ändert sich mit.
- **Sprache:** Deutsch, Englisch, Chinesisch.
- **Darstellung:** hell, dunkel oder wie dein System. Sprache und Darstellung lassen sich auch auf der Anmeldeseite wählen; beide stehen anfangs auf *Auto* und werden in diesem Browser gespeichert.
- **Zeitzone:** die deines Browsers oder eine, die du wählst. Alle Daten und Uhrzeiten richten sich danach, auch der Beginn eines Tages; die Sommerzeit wird berücksichtigt. Sie wird in deinem Konto gespeichert und gilt auf allen deinen Geräten.
- **Einheiten:** metrisch oder imperial, bar oder psi, °C oder °F.
- **Einträge pro Seite:** 5 bis 50 für alle Listen, anfangs 20. Jeder Benutzer hat seinen eigenen Wert, auf allen seinen Geräten.
- **Karten:** OpenStreetMap (Standard), Google Maps (mit eigenem Schlüssel) oder Esri (wenn der Administrator es erlaubt). Jede Karte hat eine Ebenen-Taste und daneben eine Taste, mit der sie den ganzen Bildschirm füllt. Dieselbe Taste oder Escape schließt sie wieder.
- **Konto und Passwort:** Tippe ganz oben auf deinen Namen, um das Passwort zu ändern oder dich abzumelden.
- **Für alle (Administratoren):** die Verbindung zu Tesla, Orte und Preise, Währung, Akkukapazität und Kartendienste gelten für alle Benutzer und haben eine eigene Gruppe.

<img src="images/de/phone-settings.jpg" width="32%" alt="Die Einstellungen auf dem Handy">

![Helle Darstellung](images/de/car-light.jpg)

**So geht's:** Wähle **Einstellungen** im Menü, auf dem Handy die Taste oben rechts auf der Fahrzeugseite. Die Einstellungen sind in kurze Seiten geteilt: Große Bildschirme zeigen links die Übersicht, Handys zeigen sie zuerst. Änderungen gelten sofort.

## Benutzer

![Benutzerverwaltung: Liste, Rolle und letzte Nutzung](images/de/users.jpg)

Familie oder Freunde bekommen ein eigenes Konto. Die Seite **Benutzer** sehen nur Administratoren. Sie zeigt, wer Administrator ist, wer angemeldet ist und wann jedes Konto zuletzt genutzt wurde.

**So geht's (Administratoren)**

1. Wähle **Benutzer** im Menü. Auf dem Handy steht es unter **Einstellungen → Für alle**.
2. Tippe auf **Benutzer hinzufügen**, trage einen Namen ein, wähle die Rolle und setze ein Passwort. **Erzeugen** schlägt ein zufälliges vor.
3. Tippe auf einen Benutzer, um Name oder Rolle zu ändern, ein neues Passwort zu setzen oder das Konto zu löschen. Ein neues Passwort oder eine neue Rolle meldet diesen Benutzer ab.

## Datenbankverwaltung

![Die Seite Datenbank: Größe, Datensätze und Tabellen](images/de/database.jpg)

Sieh in die eigene Datenbank der App und sichere sie. Die Seite **Datenbank** sehen nur Administratoren.

- **Übersicht:** Ein Balken zeigt, was den Platz belegt: Fahrten, Laden, Parken, Konten. Daneben stehen die letzte Sicherung, eine Integritätsprüfung und der freie Speicherplatz. Wähle eine Tabelle, um ihren Inhalt durchzublättern und zu sortieren, und einen Datensatz, um alle Felder zu sehen.
- **Abfrage:** Stelle eigene Fragen mit SQL, ausgehend von einem Beispiel oder der Tabellenliste. Abfragen können nur lesen und werden nach 10 Sekunden abgebrochen. Passwort-Hashes und Anmeldeschlüssel bleiben verborgen.
- **Sichern und Wiederherstellen:** Ein Tipp sichert alle Daten und Konten in einer Datei. Stelle die Fahrzeugdaten, die Konten oder beides wieder her.
- **Import und Export:** Nimm alle Fahrzeugdaten in ein anderes Nikolane mit oder öffne einzelne Tabellen als CSV oder JSON in anderen Programmen. Ein Import ergänzt, was fehlt, und verdoppelt nichts.

**So geht's (Administratoren)**

1. Wähle **Datenbank** im Menü. Auf dem Handy steht es unter **Einstellungen → Für alle**.
2. Tippe unter **Sichern und Wiederherstellen** auf **Jetzt sichern** und dann auf **Herunterladen**. Die Kopie auf dem Computer hilft nicht, wenn dessen Festplatte ausfällt. Bewahre die heruntergeladene Datei deshalb woanders auf. Automatische Sicherungen gibt es nicht.
3. Um zurückzukehren, tippe neben einer Sicherung auf **Wiederherstellen** oder wähle eine heruntergeladene Datei und bestätige zweimal.

### Aufzeichnungsintervall

![Aufzeichnungsintervall: wie oft Fahrten und Laden geschrieben werden](images/de/pace.jpg)

Anfangs schreibt Nikolane beim Fahren alle 10 Sekunden und beim Laden alle 30 Sekunden einen Datensatz. Das braucht bei einer Stunde Fahrt am Tag ungefähr 8 bis 14 MB im Jahr. Für feinere Routen und Kurven oder eine kleinere Datei wähle unter **Datenbank → Aufzeichnung** ein anderes Intervall: 1 bis 60 Sekunden für Fahrten und für das Laden. Bei 1 Sekunde wird jede Änderung aufgezeichnet, und die Fahrten brauchen ungefähr 75 bis 140 MB im Jahr. Die Seite zeigt, was jede Wahl an Datensätzen und Platz bedeutet.

- Die Änderung gilt sofort und nur für neue Daten. Vorhandene Datensätze werden nie ausgedünnt.
- Strecke, Höchsttempo, geladene Energie und Spitzenleistung bleiben exakt. Die Energie einer Fahrt wird aus der mittleren Leistung je Intervall berechnet.
- Je länger das Intervall, desto gröber werden die Route auf der Karte und die Kurven.
- **Kurze Stopps** auf derselben Seite legt fest, wie lange das Auto in P stehen darf, ohne dass die Fahrt endet: aus, 2, 5 (üblich), 10 oder 15 Minuten. Die Auswahl ändert auch die Anzeige früherer Fahrten, die Aufzeichnungen selbst bleiben unverändert.
- Wie oft Tesla gefragt wird, stellst du getrennt unter **Einstellungen → Tesla-Verbindung** ein: *Sparsam* (üblich) oder *Standard*. Nur wenn Tesla während einer Fahrt keinen Datenstrom sendet, gilt auch für die Anfragen das hier gewählte Intervall, mindestens aber 5 Sekunden.

## Handy, Tablet und Desktop

Nicht eine Seite, die nur verkleinert wird: Handys bekommen ein Menü am unteren Rand und eine Spalte, Tablets und Desktops zeigen Liste, Karte und Details nebeneinander. Auch der Browser im Auto funktioniert.

<img src="images/de/phone-car.jpg" width="32%" alt="Die Fahrzeugseite auf dem Handy"> <img src="images/de/phone-statistics.jpg" width="32%" alt="Die Statistik auf dem Handy">

**Wie eine App benutzen:** Auf dem iPhone in Safari öffnen und *Teilen → Zum Home-Bildschirm* wählen. Auf Android im Menü von Chrome *Zum Startbildschirm hinzufügen* oder *App installieren* wählen.

## Konten und Datenschutz

- **Die Daten bleiben auf deinem Computer.** Sie laufen über keinen Server dieses Projekts, und es gibt kein Tracking.
- **Ein Konto für jeden.** Administratoren legen Benutzer an, ändern und löschen sie. Andere Benutzer sehen die Daten, gestalten ihr eigenes Cockpit und ändern ihr eigenes Passwort.
- **Geschützte Anmeldung:** Bots werden ohne fremden Dienst abgehalten, und wiederholt falsche Passwörter führen zu einer zeitweisen Sperre.
- **Nach deinem Tesla-Passwort wird nie gefragt.** Du meldest dich auf Teslas eigener Seite an. Nikolane bekommt dafür ein Token, das es verschlüsselt speichert und nie wieder anzeigt. Es liest nur: Es sendet keine Befehle und weckt das Auto nie. Was das Token kann und welche Risiken es gibt, steht in der [README](../README.de.md#tesla-verbinden).
- Der Server fragt Tesla nach den Daten des Autos. Sonst gehen von selbst nur drei Dinge nach außen: Kartenbilder, die dein Browser lädt, sowie das Nachschlagen von Adressen und die Navigationsroute, wenn du sie einschaltest. Google Maps erhält Positionen nur, wenn du auf einen Link dorthin tippst. Eine exportierte Strecke zeigt genau, wo du warst. Überlege dir also, wem du sie gibst.

**So geht's:** Administratoren legen Benutzer unter **Benutzer** an. Eine Passwortänderung meldet die anderen Geräte ab.

## Loslegen

Du brauchst einen Computer, der eingeschaltet bleibt, mit Docker, und dein Tesla-Konto.

    ./install.sh

1. Beantworte ein paar Fragen. Am Ende zeigt das Skript einen Einrichtungscode.
2. Öffne http://localhost:14080, gib den Code ein und lege das Administratorkonto an.

   ![Ersteinrichtung: das Administratorkonto anlegen](images/de/setup.jpg)

3. Wähle die Quelle der Daten und melde dich bei Tesla an.

   ![Ersteinrichtung: Quelle wählen und verbinden](images/de/setup-source.jpg)

4. Fahr eine Runde. Wenn du zurück bist, wartet die erste Fahrt schon auf dich.

[Deinen eigenen Nikolane-Server einrichten](server.de.md) erklärt jeden Schritt, auch das Öffnen auf dem Handy und von unterwegs, Sicherungen, Aktualisierungen und Hilfe bei Problemen.

## Grenzen von 2.0

- **Die Aufzeichnung beginnt an dem Tag, an dem du deinen Tesla verbindest.** Je früher du anfängst, desto mehr sammelt sich an.
- **Die Daten kommen über die Owner API,** die Tesla für andere Apps nicht unterstützt. Sie kann jederzeit ausfallen. Teslas offizielle Fleet API ist geplant und noch nicht wählbar.
- Nikolane muss durchgehend laufen. Von Fahrten, während es stand, sind später nur Strecke und Ladestand bekannt.
- Höhe und Steigung kommen nur mit Teslas Live-Datenstrom während der Fahrt. Ohne ihn bleiben sie leer, und die Route ist gröber.
- Es zeigt ein Auto.
- Navigation heißt Ziel, Strecke, Zeit und Ladestand bei der Ankunft. Abbiegehinweise gibt es nicht.
- Verluste in kWh sind zunächst geschätzt (mit ≈ markiert). Nach zwei längeren Ladevorgängen wird die Effizienz deines Autos benutzt.

Wie alles berechnet wird: [How it works](how-it-works.md) (englisch).
