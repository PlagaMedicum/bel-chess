# Belarusian Chess
Keep `docs/` build-free and GitHub Pages-relative. Prefer native HTML/CSS and the smallest clear JS that meets the need; reuse existing code, delete obsolete paths, and avoid speculative abstractions and dependencies. Keep the UI focused on the board and essential controls.
Share one DOM-free rules engine between UI and CPU. `RULES.md` owns sources and adjudications; update the in-app rules in Belarusian and English when behavior changes.
Run `node --test test/*.test.mjs` and verify affected browser interactions. Keep private data, tracking, credentials and unlicensed assets out of source and release artifacts.
