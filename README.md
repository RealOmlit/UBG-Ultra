# UBG ULTRA

A fast, good-looking unblocked games hub with 540+ games (many self-hosted), accounts, cloaking, and a proxy launcher.

## Features
- **540+ games** with search, categories (Online, 2 Player, HTML5, Flash, Emulator, Sports), and favorites
- **Self-hosted game files** under `gfiles/` (from gfiles-master): HTML5 games, 180+ Flash games via Ruffle, and the webretro console emulator — no external game servers needed for those
- **Access key gate** — the key is stored only as a SHA-256 hash, so it never appears in the source and can't be found on Google. 5 wrong tries locks the gate for 30 seconds. Change it in Settings → Access Key. Default key: ask the site owner.
- **Anti-leak security** — `noindex`/`robots.txt` (search engines won't list the site), no-referrer everywhere, tab cloak (Google Docs / Classroom / Drive / Gmail / Wikipedia titles + icons), about:blank launching, and a configurable panic key that instantly jumps to a safe site
- **Loading screen** with animated progress and tips — customizable title and tips toggle in Settings
- **Proxy launcher** — open any site in a cloaked about:blank window, with an optional web-proxy backend (Interstellar/Ultraviolet instance) for full proxying
- **Accounts & game saves** — local accounts with salted PBKDF2-hashed passwords; favorites and recently-played follow your account and can be exported/imported as JSON
- **Customization** — 5 color themes, animated particle background toggle

## Two ways to use it

### 1. Offline / downloadable version
Download the whole repo (green **Code** button → **Download ZIP** on GitHub), unzip it, and double-click `index.html` — no server or internet needed for the 250+ self-hosted games under `gfiles/` (the game catalog is bundled in `assets/js/games.js`, so it works from `file://`). Games with external links still need internet.

### 2. Single-file version
`dist/ubg-ultra.html` is the entire site in one HTML file — upload it to any static host, or open it directly. Self-hosted games and icons load from the GitHub Pages site (`https://realomlit.github.io/UBG-Ultra/`), so publish the repo to GitHub Pages first. Rebuild it with:
```
node tools/build.mjs [base-url]
```

## Hosting
Pure static site — host on GitHub Pages, Netlify, Vercel, or any static host. No build step.

## Adding games
Edit `assets/js/games.json` and re-run `node tools/build.mjs` (regenerates `assets/js/games.js` and `dist/ubg-ultra.html`):
```json
{ "name": "My Game", "link": "https://example.com/game", "image": "assets/media/icons/mygame.webp", "categories": ["Online"] }
```
