# Nikolane

![Nikolane: live dashboard and local drive log for Tesla](docs/brand/nikolane/banners/readme-en.png)

**English** · [Deutsch](README.de.md) · [中文](README.zh.md)

**See where your Tesla's energy goes, what it costs and where it took you, and design your own live dashboard.** Nikolane is a web app for phone, tablet and desktop. It reads the car's data directly from Tesla, through an interface of its own, and keeps the record on your own computer.

"Tesla" and related marks are trademarks of Tesla, Inc.

**Current version: 2.0.0** · [Changes](CHANGELOG.md)

![Cockpit with speed, power, map and consumption](docs/images/en/cockpit.jpg)

<img src="docs/images/en/routes.jpg" width="62%" alt="All routes on one map"> <img src="docs/images/en/phone-cockpit.jpg" width="17%" alt="Cockpit on a phone"> <img src="docs/images/en/phone-charging.jpg" width="17%" alt="Charging on a phone">

The pictures show invented data. Maps © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Its own interface to Tesla

Version 2.0 gets its data through an interface to Tesla that was written from scratch for Nikolane. No other data logger, database or message service is needed: one container does everything. Two ways to Tesla share the same interface, and you choose at the first setup:

- **Owner API:** ready to use, without fees and without a server on the internet. **Risk:** Tesla does not support it for other apps, may restrict or end it at any time, and the token it needs may allow control of your car. [Read this before you connect](#connect-your-tesla).
- **Fleet API:** Tesla's official interface for other apps. The design is prepared for it; **it cannot be chosen yet**.

## What it does

- **[Live Cockpit](docs/features.md#cockpit-the-live-dashboard):** speed, output and regeneration, consumption, map, and battery on arrival
- **[Your own design](docs/features.md#design-your-own-cockpit):** 24 kinds of widgets in 146 styles; your layout is on all your devices
- **[Drives](docs/features.md#drives-every-trip-on-record)** with route and speed curve, and **[all routes on one map](docs/features.md#statistics-all-routes-on-one-map)**
- **[Parking](docs/features.md#parking-where-did-the-energy-go):** energy lost at each place, and how long Sentry Mode was on
- **[Charging](docs/features.md#charging-every-kwh-every-cent):** cost, price and power curve, worked out from your electricity price
- **[Database management](docs/features.md#database-management):** browse, query, back up, restore, import and export
- **Yours:** several users, English, German and Chinese, metric or imperial, light or dark, no tracking

**[See all features with pictures and instructions →](docs/features.md)**

## Install

New to Docker, or want to open the app on your phone or from outside? **[Set up your own Nikolane server](docs/server.md)** explains everything step by step. In short:

You need Docker with Compose, on macOS, Linux or Windows (WSL), and about 1 GB of free memory. In this folder run:

    ./install.sh

The script asks for the time zone, the port and how you want to open the app, and starts it. At the end it shows a **setup code**. Open http://localhost:14080, enter the code and create your account; the next pages help you connect your Tesla.

**The record begins when Nikolane is connected.** It must keep running: of a drive it missed, only the distance and the battery levels are known afterwards.

- Port 14080 in use? The script suggests the next free one.
- Setup code lost: `docker compose exec webapp node setup-code.js`
- Settings can be changed in `.env`; then run `./install.sh` again. `.env.example` explains them. `./install.sh --help` shows the options.

## Connect your Tesla

At the first setup, or later under *Settings → Tesla connection*, you choose where the data comes from:

| | Owner API | Fleet API |
|---|---|---|
| State in Nikolane | available | **not available yet** |
| Offered by Tesla for other apps | no | yes |
| Needs | a sign-in with your Tesla account | a Tesla developer app, a domain and a public server |
| Fees | none | by use, with a monthly discount |

For the Owner API:

1. Open Nikolane on a computer, choose the region of your Tesla account (mainland China or elsewhere) and press *Connect Tesla*.
2. Nikolane shows one command for macOS, Windows or Linux. Paste it into the terminal of the computer you are sitting at; that need not be the one Nikolane runs on.
3. Sign in on Tesla's page and allow the browser to open *Nikolane Sign-in*. You come back to Nikolane automatically, and it is connected.

The command fetches a short script from your own Nikolane, which you can read before. After the sign-in Tesla opens an address meant for its phone app; for at most ten minutes the script takes it and hands it to the page. It sees neither password nor token, needs no administrator rights and removes itself.

There are two other ways: paste the address that follows the sign-in, as long as Tesla still offers that page, or enter a refresh token you already have.

**Please read this first.** The Owner API is the interface of Tesla's own phone app. Tesla does not support its use by other apps: it may stop working at any time, and Tesla may restrict access. Whoever has the token may be able to control your car, so look after it like a car key. You use it at your own risk. Nikolane only reads: it sends no commands and never wakes the car, and it pauses its questions when nothing goes on so that the car can fall asleep.

You can revoke access at any time under third-party apps in your Tesla account.

## Safety

- The refresh token is stored encrypted in the app's volume, is never shown again and is in no backup. The key lies in the same volume, so whoever can read the whole volume can also read the token.
- Connect only your own Nikolane, on the computer itself or over HTTPS, never in someone else's installation.
- **From the internet:** put Cloudflare Tunnel (`PROXY=cloudflare`) or another reverse proxy (`PROXY=proxy`) with HTTPS in front of port 14080 and set `PUBLIC_HOST`. Another proxy must keep the `Host` header, set `X-Forwarded-Proto` and add the visitor to `X-Forwarded-For`. Choose the one that is really there: failed logins are counted by the address it reports.
- **In the home network:** the script can open the app for other devices over plain HTTP. Passwords then travel unencrypted, keeping the screen on does not work, and Docker opens the port even if a firewall such as ufw is active. Anyone in that network who also knows your public name can get around the limit on failed logins. Do not use it in a network you do not trust.
- `docker compose down -v` deletes all data.

## Places, prices and battery

Tesla sends no addresses and no prices. Under *Settings → Places and prices* an administrator can name places and give them an electricity price; the battery's capacity when new goes under *Settings → Currency and battery*. *Look up addresses* is off at first; when on, the coordinates of drives and stays are sent to OpenStreetMap's [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) service.

## Maps

Map pictures are loaded by your browser directly from the provider, which therefore sees the area you look at. The providers are OpenStreetMap (default), OpenTopoMap, Google (needs your own key) and Esri, which is off until the administrator allows it. You are responsible for following their terms.

The car tells its destination but not its route. If an administrator switches on *Settings → Maps → Navigation route*, the Cockpit draws the road there: while a Cockpit of the web app is open and the car is navigating, the server sends position and destination to the public routing service of [OSRM](https://project-osrm.org). To keep them at home, run an OSRM server of your own and set `ROUTER_URL` in `.env`. The apps for iOS and Android have a switch of their own, which changes nothing here.

## Backup and restore

Data can be backed up and restored on the page **Database**, or with a script that saves the record of the car, places, accounts and layouts to `backups/`:

    scripts/backup.sh

The connection to Tesla is not part of a backup. To restore a file of the script (this overwrites the current data):

    docker compose stop webapp
    docker compose run --rm -T --no-deps webapp sh -c 'rm -f /data/*.db /data/*.db-wal /data/*.db-shm && tar -xz -C /data' < backups/<file>-app.tar.gz
    docker compose up -d webapp

On another computer, run `./install.sh` once before these steps, and connect to Tesla again afterwards.

## Update

Run these one after the other in this folder: back up, keep the running version, get the new files, then build and start the new version.

    scripts/backup.sh
    docker tag "$(docker compose images -q webapp)" nikolane:previous
    docker compose up -d --build --wait webapp

The app is away for about 10 seconds; data, accounts, layouts and the connection stay. The last command returns when the app is healthy. If something is wrong, go back to the version before:

    docker tag nikolane:previous nikolane:2.0.0
    docker compose up -d --no-build --wait webapp

`nikolane:2.0.0` is the name after `image:` in the Compose file; use the one that stands there. If the app does not start, look at `docker compose logs webapp`.

To start over with nothing, delete `.env` and all data: `docker compose down -v && rm .env`. This cannot be undone.

## More

- [Features](docs/features.md): every page with pictures and instructions (in the app at `/help`)
- [Set up your own server](docs/server.md): from installing Docker to backups and solving problems (in the app at `/help?guide=server`)
- [How it works](docs/how-it-works.md): accounts, live data, calculations, where to change what
- For developers: the app describes its interface at `/docs`, with a sandbox to try it and an OpenAPI file at `/api/openapi.json`. Both pages can be read without a login and contain no data of yours
- [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Name and logo](TRADEMARKS.md) · [Changes](CHANGELOG.md)
- Forgotten password: `docker compose exec webapp node reset-password.js <name>`

## License

Copyright (C) 2026 Nikolane. Licensed under the [GNU Affero General Public License, version 3 or later](LICENSE) (AGPL-3.0-or-later). In short, the license text decides:

- You may use, change and pass on Nikolane, also commercially. Running it for yourself brings no duties.
- If you pass on Nikolane, changed or not, you must also provide its source code under the AGPL.
- If others use your **changed** version over a network, you must offer them its source code.
- There is no warranty.

The name and the logo are not covered: see [Name and logo](TRADEMARKS.md). Apps for phones are separate projects with their own terms and not part of this repository.

The pages include [Leaflet](https://leafletjs.com) (BSD-2-Clause) and some Material icons (Apache-2.0); see `web/public/licenses.txt`.
