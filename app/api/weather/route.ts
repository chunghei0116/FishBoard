import { fallbackHKOWeather, parseHKOWeather, type HKWeatherPayload } from "@/lib/hk-weather";

const HKO_BASE = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php";
const CACHE_TTL_MS = 10 * 60 * 1000;

let cached: { data: HKWeatherPayload; expiresAt: number } | null = null;

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 600 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function GET() {
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return Response.json(cached.data, {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      },
    });
  }

  const [rhrread, warnsum, flw] = await Promise.all([
    fetchJson(`${HKO_BASE}?dataType=rhrread&lang=tc`),
    fetchJson(`${HKO_BASE}?dataType=warnsum&lang=tc`),
    fetchJson(`${HKO_BASE}?dataType=flw&lang=tc`),
  ]);

  const payload =
    rhrread || warnsum || flw
      ? parseHKOWeather(
          rhrread as Parameters<typeof parseHKOWeather>[0],
          warnsum as Parameters<typeof parseHKOWeather>[1],
          flw as Parameters<typeof parseHKOWeather>[2],
        )
      : fallbackHKOWeather();

  if (payload.live) {
    cached = { data: payload, expiresAt: now + CACHE_TTL_MS };
  }

  return Response.json(payload, {
    headers: {
      "Cache-Control": payload.live
        ? "public, s-maxage=600, stale-while-revalidate=1200"
        : "no-store",
    },
  });
}
