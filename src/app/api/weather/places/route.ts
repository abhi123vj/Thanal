import { searchPlaces } from "@/server/weather";
import { fromThisSite, json, localeOf } from "../guard";

export const dynamic = "force-dynamic";

/** GET /api/weather/places?q=Kochi&lang=en: towns for a typed name. */
export async function GET(request: Request) {
  if (!fromThisSite(request)) return json({ error: "forbidden" }, 403);
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 80) return json({ error: "invalid" }, 400);
  try {
    return json({ places: await searchPlaces(query, localeOf(params)) }, 200, 3600);
  } catch {
    return json({ error: "unavailable" }, 502);
  }
}
