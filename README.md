# AeroDesk — Aviation Operations Toolkit

Responsive browser-based aviation tools hub. Static Cloudflare Pages site with a Pages Function for weather reports.

## Seven applications
1. European NOTAM Library — search workspace; live feed is not enabled until authorised EAD/provider access and credentials are available.
2. AeroDesk Weather — raw METAR/TAF retrieval by ICAO using NOAA Aviation Weather Center; multi-airport A4 PIC briefing with raw reports only.
3. Delay Calculator — scheduled versus actual time difference with midnight crossover.
4. IATA Delay Code Finder — searchable standard-code reference based on EUROCONTROL's public 2019 APDF Annex A. Not a replacement for the current airline-controlled AHM or locally agreed subcodes.
5. Turnaround Tracker — multiple manual flights and milestone times, held in JavaScript memory only. No localStorage, IndexedDB, cookies, database or server transmission of flight entries. Refresh/close clears all.
6. Aircraft Database — selected aircraft type starter data, not a complete or authoritative ICAO DOC 8643 database.
7. GSR Report Writer — formats user-entered facts into a draft; it does not invent or verify operational facts.

## Weather integration
`functions/api/weather.js` proxies requests to NOAA Aviation Weather Center to avoid browser CORS restrictions. Reports are shown as raw provider text. Provider availability and reporting-station coverage apply. The PIC briefing printout includes raw METAR and raw TAF only.

## Explicit limitations
- NOTAMs are not live until an authorised provider integration is configured. EAD system-to-system access may require an agreement and credentials. EAD Basic is not an operational source.
- No Windy-style weather map/radar layers are included in this build.
- Delay code reference reflects a 2019 public EUROCONTROL document. Check the current controlled manual and local subcodes.
- Aircraft reference includes 43 commercial jet and turboprop types with expandable summaries of typical role, engine options, range, wingspan, length and seating. Figures are indicative and vary by variant and operator; verify exact data against approved aircraft documentation.

## Deploy
Connect the repository to **Cloudflare Pages** (not a static Workers upload). Framework preset: None; build command blank; output directory `.`. Cloudflare Pages detects the `functions/` folder automatically. In the Cloudflare Pages project settings, set the **Deploy command to blank/None** and remove `npx wrangler deploy`; Pages performs the deployment itself and publishes the root static assets together with Pages Functions.

## Privacy and operational use
The Turnaround Tracker is intentionally session-only. Do not add persistence or network calls for flight entries. AeroDesk is an independent convenience toolkit, not an operational authority; verify information with approved company systems and current official sources.
