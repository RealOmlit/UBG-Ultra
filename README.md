# UBG ULTRA

A fast, good-looking unblocked games hub with 320+ games, accounts, cloaking, and a proxy launcher.

## Features
- **320+ games** with search, categories (Online, 2 Player, Flash, Emulator, Sports), and favorites
- **Access key gate** — the key is stored only as a SHA-256 hash, so it never appears in the source and can't be found on Google. Change it in Settings → Access Key. Default key: ask the site owner.
- **Anti-leak security** — `noindex`/`robots.txt` (search engines won't list the site), no-referrer everywhere, tab cloak (Google Docs / Classroom / Drive / Gmail / Wikipedia titles + icons), about:blank launching, and a configurable panic key that instantly jumps to a safe site
- **Loading screen** with animated progress and tips
- **Proxy launcher** — open any site in a cloaked about:blank window
- **Accounts & game saves** — local accounts with salted PBKDF2-hashed passwords; favorites and recently-played follow your account and can be exported/imported as JSON
- **Customization** — 5 color themes, animated particle background toggle

## Hosting
Pure static site — host on GitHub Pages, Netlify, Vercel, or any static host. No build step.

## Adding games
Edit `assets/js/games.json`:
```json
{ "name": "My Game", "link": "https://example.com/game", "image": "assets/media/icons/mygame.webp", "categories": ["Online"] }
```
