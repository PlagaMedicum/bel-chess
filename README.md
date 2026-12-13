# Open Belarusian Chess / Адкрытыя беларускія шахматы

An unofficial, AI-assisted implementation of [Belarusian chess](https://pras.by/cases/belarusian-chess). Game mechanics are implemented independently; publisher artwork, text and code are not included.

## Local development

Requires Node.js 24 and Python 3. Run `node --test test/*.test.mjs` for tests, then `python3 -m http.server 8765 --bind 127.0.0.1 --directory .` and open <http://127.0.0.1:8765/docs/>.

## Hosting and installation

For the `bel-chess` GitHub Pages repository, configure deployment from `main:/docs` and use HTTPS. The files in `docs/` can also be hosted on another HTTPS static host. Use the browser's install or add-to-home-screen command where available. Once the offline cache has installed, the app works without a connection; an online reload makes the page controlled on its first visit.

The app has no analytics, accounts, cookies, external scripts or fonts. Preferences and the current game are stored in this browser under `bel-chess:prefs:v1` and `bel-chess:game:v1`; clearing site data removes them. Timed games continue counting elapsed time across reloads. Undo and redo restore recorded clock values; against the computer they normally take back or replay both players’ actions. A hosting provider such as GitHub Pages may log visitors' IP addresses.

Original app code, prose and artwork are licensed under the [MIT License](docs/LICENSE.txt); this license does not apply to existing game materials. Source: [publisher's 2020 rulebook](https://api.pchess.by/Files/PDF/%D0%9F%D1%80%D0%B0%D0%B2%D1%96%D0%BB%D1%8B%202020.pdf).
