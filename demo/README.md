# Demo

Nikolane with an invented car: three months of drives, charges and parking up to now, among them trips to Austria, Italy, Switzerland, Czechia and Slovenia, and a car that drives on and on in real time, day and night. It needs no Tesla and no account there, and shares nothing with a real installation.

    demo/demo.sh start     # http://127.0.0.1:14090
    demo/demo.sh reset     # begin anew now
    demo/demo.sh stop      # removes it, nothing remains

- **Accounts:** `demo` with the password `demo` is an ordinary user who cannot change the password. The sign-in page already has both filled in. `admin` also sees users and database; its password is made at the first start and stands in `demo/.env`.
- **Every curve has data:** consumption, speed, height, power and battery level, and temperatures inside and outside that follow the time of day, the height, the sun and the heating (`warmth.mjs`). At home the car sleeps and sends nothing, so its temperatures there have a gap.
- **Charging is played fast** (about a minute and a half) between two drives, so that the Cockpit nearly always shows a drive. The distance of the current day therefore grows quickly.
- **Everything begins anew every night at 4** and at every start: the three months end today again, and what visitors changed is gone. All data is in memory only.
- **A server of one's own:** the sign-in page has a link to the guide for setting one up (`/help?guide=server`). Ordinary installations do not show it there.
- **Source code:** the sign-in page and the main page have a link to the repository on GitHub, only in the demo.
- **For developers:** the sign-in page and the main page have a link to the API documentation (`/docs`). Its sandbox is the same as in every installation, with a car of its own, and open to everyone (`API_SANDBOX: public` in `compose.yml`). Choose "This server" there to read the data of this demo, live values included; the page signs in with the public login by itself.
- On the computer itself open it as `127.0.0.1`, not `localhost`: browsers share cookies between ports, and signing in to the demo would sign you out of your own Nikolane there.
- **Showing it on the internet:** set `DEMO_HOST` in `demo/.env`, run `demo.sh start` again and point a tunnel with HTTPS at the port. Give visitors only the account `demo`. Never `admin`: it can change and delete everything in the demo.
- The places are towns picked at random, the routes come from OpenStreetMap (© OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)) through [OSRM](https://project-osrm.org).
