# Changes

## 2.0.0 (in development)

- One container, set up with `install.sh`; the server needs no npm packages
- Server (`server/`), pages (`web/`) and the description of the API between them (`contract/`) are separate; they run in one container or, if wanted, in two
- The API has a version, `/api/v1`, which keeps its meaning for other apps
- Lists and statistics are worked out in a thread of their own, so recording and live values never wait for them
- An interface to Tesla of its own, written from scratch; no other data logger, database or message service is needed
- The source of the car's data is chosen at the first setup or in the settings. All sources offer the same interface to the app
- Owner API: live values, pauses so that the car can fall asleep, no commands, no waking; the token is stored encrypted
- Sign-in on Tesla's own page, started from the setup page, with a helper for macOS, Windows and Linux that removes itself; a refresh token can still be entered
- How often Tesla is asked can be chosen: *Saving*, which is the usual one, or *Standard*
- Fleet API: shown, not available yet
- License: AGPL-3.0-or-later for the code; name and logo are reserved (`TRADEMARKS.md`)
- Setup page: first account, preferences, connection to Tesla, battery and price
- Database page for administrators: tables and sizes, read-only SQL, integrity check, backup and restore, import and export
- A drive can be opened in Google Maps as a route, and its recorded track saved as KML or GPX
- Recording interval for drives and charging, 1 to 60 seconds, chosen on the database page
- Places with names and electricity prices, a default price for charging elsewhere (0 = free), costs by hand, optional address lookup
- Car status, drives, parking with losses and Sentry Mode, charging, statistics with all routes
- **All charging places of a period on one map** in the statistics, with energy, cost and details of each place
- Curves of consumption (with the line of 100 % efficiency), elevation and temperature for drives, of battery level and temperature for charges, and of temperature for stays; the axis shows minutes and time of day
- Statistics with time parked, energy used while parked and a map of all parking places
- Statistics of many years stay fast: the figures count everything, the maps and lists show at most the newest 1000 routes and the 500 largest places, with a note
- Time zone for each user, from the browser or chosen, with summer time
- Live Cockpit with widgets that every user can arrange; the layout in use is the same on all devices of the user
- The consumption widget also shows the energy used on the trip
- The logo leads to the project's website, https://nikolane.noneai.net/
- The road to the destination on the Cockpit's map while the car is navigating, from OSRM or a routing server of one's own; off until an administrator allows it
- Long lists (drives, parking, charging) in pages on computers, loading by themselves on touch screens; every user chooses 5 to 50 entries per page
- Settings in short pages, and user management as a page of its own for administrators
- Several users, English, German and Chinese, metric and imperial units, choice of currency and maps
- Feature guide with pictures and instructions in three languages: `docs/features.md`
- Demo with an invented car, three months of data and live driving: `demo/`
- API documentation for developers at `/docs`, with an OpenAPI file and a sandbox in which an invented car drives; each address has a reference, a "Try it" tab and example code
