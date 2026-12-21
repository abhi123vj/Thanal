import { coordinatesSchema } from "@/features/weather/domain/weather";
import { currentWeather, placeName } from "@/server/weather";
import { fromThisSite, json, localeOf } from "./guard";

export const dynamic = "force-dynamic";

/**
 * GET /api/weather?lat=9.93&lon=76.27&lang=en[&named=1]
 * The current weather; with `named`, also the town at the position.
 */
export async function GET(request: Request) {
  if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
  const params = new URL(request.url).searchParams;
  const at = coordinatesSchema.safeParse({ latitude: params.get("lat"), longitude: params.get("lon") });
  if (!at.success) return json({ error: "invalid" }, 400);
  try {
    const [weather, place] = await Promise.all([
      currentWeather(at.data),
      params.get("named") === "1" ? placeName(at.data, localeOf(params)) : null,
    ]);
    return json({ ...weather, place }, 200, 300);
  } catch {
    return json({ error: "unavailable" }, 502);
  }
}
