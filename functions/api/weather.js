const ICAO = /^[A-Z0-9]{4}$/;
const ALLOWED = new Set(["metar", "taf", "airsigmet"]);

export async function onRequest({ request }) {
  const url = new URL(request.url);
  const type = (url.searchParams.get("type") || "metar").toLowerCase();
  const icao = (url.searchParams.get("icao") || "").toUpperCase();

  if (!ALLOWED.has(type)) return json({ error: "Unsupported weather product." }, 400);
  if (type !== "airsigmet" && !ICAO.test(icao)) {
    return json({ error: "Enter a valid four-character ICAO code." }, 400);
  }

  const upstream = new URL(`https://aviationweather.gov/api/data/${type}`);
  if (icao) upstream.searchParams.set("ids", icao);
  upstream.searchParams.set("format", "raw");

  try {
    const response = await fetch(upstream.toString(), {
      headers: { "User-Agent": "AeroDesk/1.0 (public aviation convenience toolkit)" },
      cf: { cacheTtl: 60, cacheEverything: true }
    });
    if (response.status === 204) {
      return json({ type, icao, raw: "", message: "No report currently available." }, 200, {
        "Cache-Control": "public, max-age=30"
      });
    }
    if (!response.ok) {
      return json({ error: `Weather provider returned HTTP ${response.status}.` }, 502);
    }
    const raw = await response.text();
    return json({
      type, icao, raw,
      retrievedAt: new Date().toISOString(),
      source: "NOAA Aviation Weather Center"
    }, 200, { "Cache-Control": "public, max-age=60" });
  } catch {
    return json({ error: "Weather provider could not be reached. Please try again." }, 502);
  }
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      ...extra
    }
  });
}
