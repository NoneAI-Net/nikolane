# Changes

## Unreleased

- The car page shows the last 24 hours: when the car was driving, charging, online, asleep or offline, and how long each of them
- The last 24 hours, also in the Cockpit, include a drive or a charge that is still going on; until now it appeared only after its end
- Every map can fill the whole screen, with a button of its own beside the layer button; the same button or Escape leads back to the page
- Charging panel in the Cockpit: a car of glass with its battery and the energy flowing in, the figures and the curves of power and battery. AC, DC and Superchargers each have their own colour, charger and movement, and more power moves faster. It opens by itself during a charge when a built-in layout is in use, a button at the top changes back, and it is a widget style for own layouts
- Range added by charging: on the car page during a charge, for every charge, for the chosen period, in the statistics, for each charging place and in the Excel files. The API gives it as `km` of a charge and of sums of charges, and as `chargeKm` of the statistics; `rate` of the battery is the energy per km of range, from which the panel tells the charging speed

## 2.0.0 (2026-12-28)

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
- Setup page: first account, preferences, address lookup (off at first), connection to Tesla, battery and price
- The list of drives tells administrators why places are unknown while the address lookup is off
- Database page for administrators: tables and sizes, read-only SQL, integrity check, backup and restore, import and export
- A drive can be opened in Google Maps as a route, and its recorded track saved as KML or GPX
- Recording interval for drives and charging, 1 to 60 seconds (at first 10 for drives and 30 for charging), chosen on the database page
- Short stops, such as picking somebody up, no longer split a drive: parts with at most 5 minutes in between are shown as one, also for earlier drives; the database page offers 2, 5, 10 or 15 minutes or none. The API names the stops in `stops`, and `duration_min` is the time at the wheel
- Places with names and electricity prices, a default price for charging elsewhere (0 = free), costs by hand, optional address lookup
- New pages for a single drive, stay and charge: the main figures first, all curves in one card with a moment that stays, the battery as a bar, charges of a stay that open their bill
- Car status, drives, parking with losses and Sentry Mode, charging, statistics with all routes
- All curves have a tinted area below the line
- Drives, parking, charging and statistics choose their period in the same way: 7 days, week, month or own dates; day, year and everything stand beside them on a wide screen and in the calendar on a narrow one
- Drives, parking, charging and statistics can be saved as an Excel file with everything in the chosen period, in the language, units and time zone of the pages
- **All charging places of a period on one map** in the statistics, with energy, cost and details of each place
- Charges have different icons for AC, DC and Tesla Superchargers; the API tells them apart with `dc` and `supercharger`. Older records without this value go by the name of the place
- The charging page has a map of all charging places, like the parking page; every charge and every stay shows its position on a map of its own
- Parking and charging have the same pages: the map with all places beside the list, the same rows and the same details. Choosing an entry again, *All places* or an empty spot on the map takes the choice back, and the map shows all places again
- Curves of consumption (with the line of 100 % efficiency), elevation and temperature for drives, of battery level and temperature for charges, and of temperature for stays; the axis shows minutes and time of day
- Statistics with time parked, energy used while parked and a map of all parking places
- Statistics of many years stay fast: the figures count everything, the maps and lists show at most the newest 1000 routes and the 500 largest places, with a note
- Time zone for each user, from the browser or chosen, with summer time
- Live Cockpit with widgets that every user can arrange; the layout in use is the same on all devices of the user
- Two built-in Cockpit layouts, *Simple* and *Detailed*, chosen like one's own; there is no separate display mode any more
- The consumption widget also shows the energy used on the trip
- The logo leads to the project's website, https://nikolane.noneai.net/
- The road to the destination on the Cockpit's map while the car is navigating, from OSRM or a routing server of one's own; off until an administrator allows it. The switch is for the web app only; the apps have their own and find the road themselves (`GET /api/v1/live?road=1`)
- Long lists (drives, parking, charging) in pages on computers, loading by themselves on touch screens; every user chooses 5 to 50 entries per page
- Settings in short pages, and user management as a page of its own for administrators
- Several users, English, German and Chinese, metric and imperial units, choice of currency and maps
- Feature guide with pictures and instructions in three languages: `docs/features.md`
- The same guide as a page of the app at `/help`, in the language of the app and readable without signing in; the sign-in page, the menu and the car page on a phone link to it
- Guide to setting up a server of one's own in three languages, from installing Docker to access from outside, backups and solving problems: `docs/server.md`, in the app at `/help?guide=server`
- API documentation, feature guide and server guide begin with the road of the sign-in page, by day or by night as the theme is. The first installation lies on the same picture
- Demo with an invented car, three months of data and live driving, with a link to the source code on GitHub: `demo/`
- API documentation for developers at `/docs`, with an OpenAPI file and a sandbox in which an invented car drives; each address has a reference, a "Try it" tab and example code; JSON is coloured, and its levels fold one by one or all at once
