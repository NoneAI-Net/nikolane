# Contributing

**Reports of problems and ideas are very welcome**, in English, German or Chinese: please open an issue.

**Code from others is not accepted for now**, and pull requests are closed without being merged. The copyright is to stay in one hand, because parts of this project are also used in separate apps that are not open source. Taking in code would need an agreement on that first, and there is none yet. Please describe your idea or the cause of a problem in words instead, and do not post longer pieces of code in issues.

This does not limit your rights: under the [AGPL](LICENSE) you may change Nikolane and publish your own version, with [another name and logo](TRADEMARKS.md).

[How it works](docs/how-it-works.md) explains the parts and where to change what. The aim is little code and few packages: the server uses none, the pages one.

The rest of this page is for work on the code, also on a version of your own.

## Tests

- Node 24, takes seconds: `npm test` in `server/` (accounts, calculations, API) and in `web/` (translations, time zones), and `node --test test/project.test.js` for what must fit together. Building the pages needs `npm ci --ignore-scripts` in `web/` first.
- `test/run.sh` (Docker): the app runs with 60 invented days, and an invented source sends it a drive. Then the same with pages and server in two containers. It uses its own project and removes it afterwards. With `--keep` it stays for a look at http://localhost:24080.

GitHub runs all of them for every change, and also the installer and the image for Intel and ARM.

## Please keep in mind

- Never put real drives, addresses, coordinates, tokens or host names into code, tests or pictures. `server/invent.js` makes invented data.
- New texts are needed in all three languages.
- Look at changed pages on phone, tablet and desktop size, light and dark.
- Everything that comes from the car, from Tesla or from people is written with `esc()` or `textContent`.
- `server/source/` never sends commands to the car and never wakes it. Tests use an invented Tesla (`server/test/source.test.js`), never a real account.
- To keep your e-mail address private in commits: GitHub → Settings → Emails → *Keep my email addresses private*, then `git config user.email <the noreply address shown there>`.

## A release

1. Set the version in `server/package.json`, `web/package.json` and `web/package-lock.json`, in `docker-compose.yml`, `docker-compose.split.yml`, `test/compose.yml` and `demo/compose.yml`, run `node contract/build.js`, and describe it in `CHANGELOG.md`.
2. Tag it, for example `v2.0.0`. GitHub tests it and publishes the image on ghcr.io.
