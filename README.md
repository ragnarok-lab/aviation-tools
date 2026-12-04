# AeroDesk — Aviation Tools

A responsive, static website starter for a public aviation tools hub.

## Included
- Responsive AeroDesk homepage and tool directory
- Professional navy aviation-inspired design
- Live UTC clock with a 24-hour display, UTC date and ISO-style Z timestamp
- Clock updates every second and uses the browser's system clock rendered explicitly in UTC
- Mobile navigation
- No backend, database, build step or dependencies required

## Run locally
Open `index.html` in a browser. For the most reliable local testing, use a simple static server (for example, VS Code Live Server).

## Deploy to Cloudflare Pages
1. Create a GitHub repository named `aviation-tools`.
2. Upload the contents of this folder to the repository root.
3. In Cloudflare, open **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
4. Select the repository.
5. Set:
   - Framework preset: `None`
   - Build command: leave blank
   - Build output directory: `.`
6. Deploy.

Cloudflare Pages will publish the site at a `*.pages.dev` address. Later pushes to the production branch trigger a new deployment.

## Add another tool
Create a folder under `tools/`, for example `tools/delay-calculator/`, and add an `index.html`. Link to it from the homepage directory. Reuse `../../assets/css/style.css` for shared styling.

## UTC clock notes
- The clock displays UTC only, in 24-hour format, and refreshes every second.
- It uses the device's system clock and formats the instant with the UTC time zone; it does not display or convert local time.
- For operationally critical timing, verify device synchronisation and follow approved company systems and procedures. AeroDesk is an independent convenience toolkit, not an operational authority.
