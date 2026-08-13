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

## Hosting
Pure static site — host on GitHub Pages, Netlify, Vercel, or any static host. No build step.

## Adding games
Edit `assets/js/games.json`:
```json
{ "name": "My Game", "link": "https://example.com/game", "image": "assets/media/icons/mygame.webp", "categories": ["Online"] }
```
