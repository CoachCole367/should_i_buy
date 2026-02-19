# Universalis Sheets API (Cloudflare Pages) - V1

This project is ready for Cloudflare Pages + Functions.

## What is included
- Static dashboard UI at `/` (`public/index.html`)
- CSV endpoints for Google Sheets `IMPORTDATA()` under `/api/*`
- TypeScript Functions in `functions/api/*.ts`
- Shared logic in `src/*.ts`
- Legacy Google Apps Script files archived in `legacy/apps-script/`

## Local run
```bash
npm i
npm run types
npm run dev
```

## Endpoints (CSV)
- `/api/lowest?scope=NA&itemId=22528&hq=0`
- `/api/lowest-world?scope=NA&itemId=22528&hq=0`
- `/api/hist?scope=NA&itemId=22528&days=30&hqMode=ALL&metric=MEDIAN`
- `/api/sales-daily?scope=NA&itemId=22528&days=30&hqMode=ALL`

## Scope metadata endpoint (JSON)
- `/api/scopes` returns Regions, Data Centers, and Worlds for the dashboard scope dropdown.

## Google Sheets examples
```gs
=IMPORTDATA("https://YOURDOMAIN.pages.dev/api/lowest?scope=NA&itemId=22528&hq=0")
=IMPORTDATA("https://YOURDOMAIN.pages.dev/api/lowest-world?scope=NA&itemId=22528&hq=0")
=IMPORTDATA("https://YOURDOMAIN.pages.dev/api/hist?scope=NA&itemId=22528&days=30&hqMode=ALL&metric=P20")
=IMPORTDATA("https://YOURDOMAIN.pages.dev/api/sales-daily?scope=NA&itemId=22528&days=30&hqMode=ALL")
```

## Cloudflare Pages deployment
1. Push this folder to GitHub.
2. In Cloudflare Dashboard, create a Pages project and connect the repo.
3. Build settings:
   - Framework preset: `None`
   - Build command: leave blank
   - Output directory: `public`
4. Deploy.

If this is inside a larger monorepo, set Pages **Root directory** to `should_i_buy`.

## Verify after deploy
- Open `https://YOURDOMAIN.pages.dev/` and run an item lookup.
- Open one CSV endpoint directly, for example:
  - `https://YOURDOMAIN.pages.dev/api/lowest?scope=NA&itemId=22528&hq=0`
- Confirm Sheets formula returns data via `IMPORTDATA()`.
