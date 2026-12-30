# How it works

## Parts

Nikolane has three parts that do not use each other's files:

| Folder | What it is |
|---|---|
| `server/` | records the car and answers the API; Node, no npm packages |
| `web/` | the pages, built with Vite; they know the server only through the API |
| `contract/` | the description of the API and its version, for the server, the pages and other apps |

Normally one container has them all. [They can also run apart](#pages-and-server-apart). Inside the server:

| Part | Task |
|---|---|
| `server/source/` | gets the car's data; the only part that knows Tesla |
| `server/recorder.js`, `sentry.js` | record drives, charges, states and Sentry Mode |
| `server/live.js` | passes live values to open pages |
| `server/queries.js`, `api.js` | answer the questions of the pages |
| `server/reports.js` | works out lists and statistics in a second thread |

## Where the data comes from

The interface to Tesla is Nikolane's own code, written from scratch.

- Every source offers the same: `check()` tries what an administrator entered and names the cars, `create()` returns an object with `start()` and `stop()`. While running it reports values with `say(values)`, its condition with `status(code)` and changed secrets with `keep(secrets)`. The names, units and types of the values are in `source/fields.js`; anything else is dropped. The rest of the app does not know which source is in use. `server/test/source.test.js` contains the rules for all of them.
- `source/index.js` keeps the choice. What is needed to sign in is stored encrypted (AES-256-GCM) in `/data/source.sealed`; the key is in `/data/source.key`. Neither is in a backup, and neither leaves the server through the API.
- **Owner API** (`owner.js`, `tesla.js`, `stream.js`, `http.js`): asks for the values as often as `PACE` says, or less often with the option *Saving* (`SAVING`), which is the usual one. While driving, Tesla also pushes speed, power and position over a WebSocket; without it, the questions follow the recording interval for drives, but at least five seconds lie between them. When nothing has gone on for ten minutes, it pauses its questions about values for twenty minutes, because they keep a car awake; it then only asks whether the car is asleep. It has no code for commands or for waking the car.
- **Sign-in at Tesla** (`signin.js`, `source/helper/`): OAuth 2 with PKCE on Tesla's own page. The secret of each sign-in stays in the server's memory for ten minutes and works once. Tesla only returns to an address of its phone app (`tesla://auth/callback`). A script for the administrator's computer therefore takes that address and opens the app with it (`#tesla/…`); the page passes it on with `POST /api/v1/signedin`. The script is fetched with an unguessable address and holds no secret. Pasting the address does the same without a script.
- To try the sign-in without Tesla: `test/tesla.mjs` is an invented one.
- **Fleet API** (`fleet.js`): only its place is prepared. It is shown as not available and cannot be chosen.
- A new source: a file in `source/`, an entry in `KINDS` and its texts under `src.kinds` in `i18n.js`. For tests and the demo, `SOURCE_MODULE` names a file outside of the app to use instead.
- Name, logo and icons follow the [brand guidelines](brand/nikolane/README.md). The app has copies of the files it needs in `web/public` and `web/src/brand`; a test compares them.
- The app's own database is SQLite, built into Node. `server/recorder.js` writes drives, charges, states and readings from the values, `server/queries.js` reads them for the pages, and `server/places.js` looks after names and prices. With a longer recording interval, the recorder still follows every value: it writes the average power since the line before (marked with `mean` in `points`), so the energy of a drive stays right.
- The database page is `server/database.js`. Slow work (queries, exports, backups, checking uploads) runs in `server/dbtool.js`, a process of its own, so that recording goes on. Restoring and importing copy lines into the live files (`server/copy.js`); a restore pauses the app for a few seconds when there is a lot of data. When importing, entries at the same time as recorded ones are skipped, and an incomplete entry (`partial`) gives way to a complete one.
- Lists and statistics over a period (`drives`, `charges`, `parking`, `stats`, `routes`) are worked out in a thread of their own (`server/reports.js`), which only reads. Recording and live values go on meanwhile. The sandbox does without it, because its data is only in memory.
- Backups made on the page are in `/data/backups`, temporary files in `/data/temp`.
- Accounts, layouts, car looks, each user's page size and time zone, and settings are in `/data/auth.db`; the record of the car, places and the Sentry Mode history in `/data/history.db` (volume `nikolane-data`).
- The currency, the Google Maps key, the battery's capacity, and the permissions to use Esri maps, to look up addresses and to ask for the navigation route are settings of the whole installation, also in `auth.db`. The currency only changes the symbol.
- Language, theme, units, map provider and map layer are kept in each browser.
- Cockpit layouts, and which one is in use, belong to the account and are the same on all its devices. A layout has up to three arrangements: large screen, upright (phones and upright tablets) and phone sideways. A missing one is arranged automatically.
- Live values reach the pages through one lasting connection (`/api/v1/live`). A page connects again by itself after an interruption, also when nothing was heard for 40 seconds. A user can have 20 open pages; the oldest makes room for a new one.

## Accounts

- A new installation has no account. The first administrator is created with the setup code, which is in the log and is deleted afterwards. The other steps of the setup page can be left for later; `web/src/setup.js` contains the pages.
- An administrator sets passwords of 2 characters or more. Other users who change their own need 10 or more, with three of: capital letters, small letters, digits, symbols.
- Each login first solves a small calculation in the browser. Ten failures from one address within 15 minutes block it for 15 minutes, then twice as long each time. A login forgives only the failures made with the same name. Blocks are forgotten on restart.

## Data

- Times are stored in UTC milliseconds. Days begin in the time zone the user has chosen (`prefs` in `auth.db`), otherwise in the one the browser sends with each question (`X-Time-Zone`), otherwise in `TZ`; `server/zone.js` works out midnight from the zone's name, so summer time is right. Names of backup files follow `TZ`. A drive or charge belongs to the day on which it began.
- Parking across the edge of the chosen dates counts only for the time inside; its loss is shared out by time. Energy charged while parked is not counted as loss.
- `drives` has one line for every time the car was in D, R or N. `queries.js` puts lines together to one drive when the car stood no longer than `pause` minutes between them (`accounts.pace()`, 5 at first, 0 = never), without a charge in between and without an incomplete entry. Nothing in the file changes, so the choice also counts for the past. The drive has the number of its first line, belongs to the day on which that began, and can be asked for by the number of any of its lines; `stops` tells the stops. Its duration and energy are the sums of the lines. A stay has the number of the last line before it. Database page, backups, import and export show the single lines.
- A line of `drives` begins and ends with the state `driving`. If the car or the source is silent for 15 minutes, it ends with the last values received. What changed while the app was not listening becomes one "incomplete" entry.
- The car's efficiency (kWh per km of range) is the median of the charges that added 20 km or more and ended at 95 % or less; at least two are needed. Until then energy used comes from the measured power, and losses in kWh are estimated and marked ≈.
- The cost of a charge is worked out when it ends: energy drawn from the plug × the place's price + the fixed fee. Outside all places the default price counts (0 = free, empty = no cost); if a place with a price is added there later, its price replaces the default one. A place without a price has no cost. A price entered later also counts for earlier charges there without a cost. During a charge the cost shown is an estimate. An administrator can enter the cost of a charge by hand.
- The line of 100 % efficiency in the consumption curve is that same value per kilometre; the curve itself comes from the measured power.
- Tesla sends the temperatures inside and outside, but not that of the battery.
- Tesla sends whether Sentry Mode is on but no history, so the app records it itself. Times without a connection count as "no record".
- Tesla gives the destination, remaining distance, time and arrival charge of a navigation, but no route or turns. If allowed, `road.js` asks OSRM for the ways there, takes the one whose length fits best to the car's remaining distance, and sends it to open Cockpit pages as the live value `road`; it is not recorded. It asks again when the car is more than 80 m beside it, at most every 10 seconds.
- Routes on the statistics map are simplified (about 10 m).
- The statistics count everything, but send at most the newest 1000 routes and the 500 largest places of each kind (`MOST` in `queries.js`), because all tracks of many years do not fit into the container's 256 MB. `total`, `spotsTotal` and `staysTotal` tell the page how many there are.
- Drives, charges and stays are sent in parts of 5 to 50 entries. The places on the parking map come with each page and stand for the whole period.

## Interface for developers

- **Version:** every address carries it, `/api/v1/…`. Within a version, addresses and fields may be added, but none is removed or changes its meaning; for that, a new version (`VERSION` in `contract/openapi.js`) would be offered next to the old one. `/api/…` without a version means version 1.
- `contract/openapi.json` is the same description as one file, for tools and apps in any language. After a change run `node contract/build.js`; a test fails if it is out of date.
- `server/api.js` answers everything under `/api/v1`. `contract/openapi.js` describes it in three languages; the server gives it out as `/api/v1/openapi.json?lang=en`, and the page `/docs` (`web/src/docs.js`) shows it. Both can be read without a login and contain nothing about the car.
- The sandbox under `/sandbox/api/v1` is the same `api.js` with other data (`server/sandbox.js`): three weeks of an invented car that goes on driving, in memory only, with its own accounts and its own cookie (login `sandbox`, password `sandbox`). It is made at the first question, forgotten after half an hour without one, and begins anew after six hours at the latest. Everyone shares it. Passwords, accounts and the database page cannot be used there.
- `API_SANDBOX` in `.env`: `on` opens it in the home network and, under the public name, to everyone signed in; `public` opens it to all; `off` closes it. A change needs `docker compose up -d webapp`.
- `/help` is the feature guide and `/help?guide=server` the guide to setting up a server. `web/markdown.js` turns `docs/features*.md`, `docs/server*.md` and their pictures into them while the pages are built, so the text is changed in one place only. `lang=de` in the address opens them in a certain language.
- `/docs` is a page of our own, not Swagger UI; the OpenAPI file is standard 3.1 and can be loaded into Swagger UI, Postman and the like. Each address has three tabs: reference, "Try it" and example code (curl, JavaScript, Python). With the sandbox chosen, "Try it" on a reading address shows its answer at once, and an `{id}` is filled with the newest entry. The live stream and all changes wait for the button. The choice of light or dark is the same as in the app.
- On `/docs`, "This server" uses the login of the browser and runs only reading requests. Where the sign-in page shows a login to everyone (`SHOWN_LOGIN`, the demo), `/docs` signs in with it by itself, and the sign-in and main pages show a link to `/docs`.
- `server/test/openapi.test.js` compares every answer of the sandbox with its description and fails when an address or an error code is not described.

## Pages and server apart

    docker compose -f docker-compose.yml -f docker-compose.split.yml up -d --build

- `webapp` is then only the server and `web` an nginx with the pages, which passes `/api` on (`web/nginx.conf`). Data and settings stay the same. To keep it that way, put `COMPOSE_FILE=docker-compose.yml:docker-compose.split.yml` into `.env`.
- To change only the pages: `docker compose -f docker-compose.yml -f docker-compose.split.yml up -d --build --no-deps web`. Recording goes on.
- Any other web server can give out `web/dist` as well. Pages and API must have the same address, because the login cookie is only for one site (`SameSite=Strict`); the server allows no requests from pages elsewhere.
- Without `web/dist` next to it, the server answers only the API.

## Reading the code

The code is compact: lines are long, and names that are used all the time are short. Every file begins with what it is for, and comments say why something is done. The same short names mean the same nearly everywhere:

| Name | Meaning |
|---|---|
| `a`, `b` | beginning and end of a time, in ms (UTC); in database columns also `level_a`, `level_b`: the value at the beginning and at the end |
| `at` | one moment, or a position `[latitude, longitude]` |
| `c`, `d`, `h`, `p` | on the server: car, drive, charge, recorded lines |
| `r` | the car's rate: kWh per km of range |
| `v`, `t` | values of the car; a time |
| `l`, `k`, `n` | a list, a key, a number |
| `T`, `U`, `f` | in the pages: texts of the language in use, units, formatted number |
| `has(v)` | is there a value; a missing one is `null` and is shown as a dash, never guessed |

Inside the app, everything is in km, km/h, kW, kWh, °C and bar; the pages change units only when they show a value. Good places to begin:

1. `contract/openapi.js`, or the page `/docs`: what the server can be asked.
2. The tables at the top of `server/recorder.js`: what is stored, with every column explained.
3. `server/server.js`: how the parts are put together. Then `recorder.js` for writing and `queries.js` for reading.
4. The top of `web/src/main.js`: how a page is loaded and drawn. `read()` in `web/src/cockpit.js` does the same for the Cockpit.
5. The tests in `server/test/`: their names say in one sentence each what is expected.

## Changing things

- A new or changed address under `/api/v1`: `server/api.js` and its description in `contract/openapi.js`; then `node contract/build.js`.
- Texts and translations: `web/src/i18n.js`. All three languages need the same keys.
- Colours, corners and sizes: `web/src/tokens.css`, used by `style.css`, `docs.css` and `help.css`. `cover.css` is the head with the picture that `/docs` and `/help` share; `looks.js` and `looks.css` are the choice of appearance and language there and on the sign-in page. `cockpit.css` is loaded together with it, so do not use a class name twice.
- Curves over time: `chart.js`; which ones a page shows is in `CURVES` in `main.js`.
- The charging panel of the Cockpit: `chargescene.js` and `chargescene.css`; when it shows is decided by `follow()` in `cockpit.js`. The glass car is `glassCar()` in `cars.js`.
- The last 24 hours on the car page and in the Cockpit: `day.js` works out the stretches of time for both.
- Dates are chosen with one shared control: `datepicker.js`.
- Car drawings: `cars.js`. A new model must also be added to the list in `server/auth.js`.
- Map providers: `maps.js`; a new address must also be allowed in the Content-Security-Policy in `server/server.js` and `web/nginx.conf`.
- A Google Maps key is visible to everyone who can sign in. In Google Cloud, limit it to your own address and the Map Tiles API, and set a daily quota.
- Rebuild: `docker compose up -d --build webapp`
- Live reload (Node 26): `npm ci && npm run dev` in `web/`, with the app running on port 14080.
