# Open Belarusian Chess / Адкрытыя беларускія шахматы

**[Play online / Гуляць анлайн](https://plagamedicum.github.io/bel-chess/)**

[![Donate using Liberapay](https://img.shields.io/badge/Liberapay-F6C915?style=for-the-badge&logo=liberapay&logoColor=black)](https://liberapay.com/buljion) [![Donate using Ko-fi](https://img.shields.io/badge/Ko--fi-FF6433?style=for-the-badge&logo=ko-fi&logoColor=black)](https://ko-fi.com/buljion)

An unofficial, AI-assisted implementation of [Belarusian chess](https://be.wikipedia.org/wiki/Беларускія_шахматы). Game mechanics are implemented independently; publisher artwork, text and code are not included.

## Gameplay previews

Both previews show the same engine-played game, replayed with simulated thinking time.

| Middlegame · Dark theme | Checkmate · Light theme |
| :---: | :---: |
| <img src="docs/screenshots/game-dark.webp" width="420" alt="A contested Belarusian chess middlegame with both clocks and the move history visible"> | <img src="docs/screenshots/checkmate-light.webp" width="420" alt="Black wins by checkmate; the result offers to review the board or start the next game"> |

## Local development

Run `node --test test/*.test.mjs` with Node.js 24. To play locally, run `python3 -m http.server 8765 --bind 127.0.0.1 --directory app` and open <http://127.0.0.1:8765/>. Neither tool is required to play the hosted game.

`app/` is the complete, build-free site. `rules.mjs` owns game legality, `match.mjs` owns match state, and the computer searches the same rules in a browser worker. `app.mjs` connects the interface and browser storage to the match. Tests and maintainer notes stay outside the published directory.

See [Artwork](docs/artwork.md) for the reasoning and historical references behind the pieces and throne.

## Hosting and installation

1. Create an empty GitHub repository named `bel-chess`, add its URL as `origin`, and push `main`.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. In **Actions → Deploy static site to Pages**, select **Run workflow** on `main` for each release. Pushes do not trigger it, and there is no schedule. Open the URL shown by the successful `github-pages` deployment.

The workflow runs the tests before uploading only `app/`, without a build. After publishing, the same run checks that the live home page and assets match the release byte for byte. The same directory works on any HTTPS static host. Use the browser's install or add-to-home-screen command where available. Once the offline cache has installed, the app works without a connection; an online reload makes the page controlled on its first visit.

On first launch, **New Game** opens so you can choose two players or the computer (Easy, Normal, or Hard), and play untimed or set a clock for each player. If a game is already saved, it resumes instead. **Settings → Show clocks** hides or shows the display without pausing timed play. After a game, **Review board** opens the final position and move history; **Play again** starts fresh with the same settings, including difficulty.

The offline cache stores only the game's listed static files. It fetches those files without credentials and rejects redirects. When a new version is ready, **Update available — Reload** switches to it and reloads open game tabs. Updates replace only the offline files, not saved games or preferences.

The app has no analytics, accounts, cookies, external scripts or fonts. Preferences and the current game are stored in this browser under `bel-chess:prefs:v1` and `bel-chess:game:v1`; clearing site data removes them. In timed games, Black’s clock starts after White’s first move. Once running, the active clock continues across reloads. Undo and redo restore recorded clock values; against the computer they normally take back or replay both players’ actions. A hosting provider such as GitHub Pages may log visitors' IP addresses.

Original app code, prose and artwork are licensed under the [MIT License](app/LICENSE.txt); this license does not apply to existing game materials. Source: [publisher's 2020 rulebook](https://api.pchess.by/Files/PDF/%D0%9F%D1%80%D0%B0%D0%B2%D1%96%D0%BB%D1%8B%202020.pdf).
