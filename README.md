# DropZone — Free Fire UID Checker

A responsive static Free Fire player lookup interface powered by the DevYasinX public API.

## Features
- UID lookup with numeric validation (5–20 digits)
- Player name, level, region, likes and experience
- Battle Royale and Clash Squad rank panels
- Guild and pet information
- Raw JSON viewer and copyable profile summary
- Loading, timeout, API error and rate-limit states
- No login, API key, database, framework or build step

## API
- Base URL: https://auraffxserverinfocheckerapi.onrender.com
- Health: GET /health
- Player: GET /api/player?uid={UID}

The hosted API may need time to wake up after inactivity. The browser client allows up to 75 seconds and handles HTTP 429.

## Run locally
Open index.html in a browser, or run:
```bash
python -m http.server 8080
```
Then visit http://localhost:8080.

## Deploy
This is a static site. Enable GitHub Pages under Settings → Pages, select branch main and folder /(root). It can also deploy to Cloudflare Pages, Netlify or Vercel with no build command.

## Privacy
No account or lookup history is stored by this site. A submitted UID is sent to the third-party API. Do not enter passwords, recovery codes or other private information.

## Disclaimer
DropZone is an independent fan-made utility and is not affiliated with Garena or Free Fire. Data may be incomplete or unavailable if the upstream API changes or is offline.

## License
MIT. See LICENSE.