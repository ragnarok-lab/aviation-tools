export async function onRequestGet({ request }) {
  const cache = caches.default;
  const cacheKey = new Request(new URL("/__aerodesk_forecast_grid_v2", request.url).toString());
  const cached = await cache.match(cacheKey);
  if (cached) {
    const headers = new Headers(cached.headers);
    headers.set("X-AeroDesk-Weather-Cache", "HIT");
    return new Response(cached.body, { status: cached.status, headers });
  }

  const points = [];
  for (let lat = 24; lat <= 72; lat += 8) {
    for (let lon = -12; lon <= 44; lon += 8) points.push([lat, lon]);
  }
  const params = new URLSearchParams({
    latitude: points.map(p => p[0]).join(","),
    longitude: points.map(p => p[1]).join(","),
    hourly: "temperature_2m,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl",
    forecast_days: "2",
    timezone: "UTC",
    wind_speed_unit: "kn"
  });

  try {
    const upstream = await fetch("https://api.open-meteo.com/v1/forecast?" + params, {
      headers: { "Accept": "application/json", "User-Agent": "AeroDesk/1.0" }
    });
    if (!upstream.ok) {
      return json({ error: "Open-Meteo returned HTTP " + upstream.status }, 502);
    }
    const payload = await upstream.json();
    const rows = Array.isArray(payload) ? payload : [payload];
    if (rows.length !== points.length || rows.some(row => !row.hourly || !row.hourly.temperature_2m)) {
      return json({ error: "Open-Meteo returned incomplete forecast data" }, 502);
    }
    const response = json(rows, 200, {
      "Cache-Control": "public, max-age=0, s-maxage=1800",
      "X-AeroDesk-Weather-Cache": "MISS"
    });
    await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    return json({ error: "Forecast upstream unavailable: " + (error?.message || "network error") }, 502);
  }
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extra }
  });
}
