import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/server/env", () => ({ getEnv: () => ({ OPEN_METEO_API_KEY: undefined }) }));
const { GET } = await import("./route");
const places = await import("./places/route");

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const forecast = {
  current: { temperature_2m: 27.4, apparent_temperature: 30.1, weather_code: 2, is_day: 1 },
};
const reply = (body: unknown, status = 200) => Response.json(body, { status });
const ask = (query: string, headers: HeadersInit = { "sec-fetch-site": "same-origin" }) =>
  new Request(`http://localhost/api/weather?${query}`, { headers });
const askedUrls = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)));

it("sends the providers a rounded position, and names the town when asked", async () => {
  fetchMock.mockImplementation(async (url) =>
    String(url).includes("nominatim")
      ? reply({ address: { city: "Kochi", state: "Kerala" } })
      : reply(forecast),
  );
  const response = await GET(ask("lat=9.931234&lon=76.267345&lang=ml&named=1"));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    temperature: 27.4, feelsLike: 30.1, code: 2, isDay: true, place: "Kochi",
  });
  const [weather, place] = askedUrls() as [URL, URL];
  expect(weather.host).toBe("api.open-meteo.com");
  expect(weather.searchParams.get("latitude")).toBe("9.93");
  expect(place.searchParams.get("lon")).toBe("76.27");
  expect(place.searchParams.get("accept-language")).toBe("ml");
  expect(response.headers.get("cache-control")).toBe("private, max-age=300");
});

it("still gives the weather when the town cannot be found", async () => {
  fetchMock.mockImplementation(async (url) =>
    String(url).includes("nominatim") ? reply({}, 500) : reply(forecast),
  );
  const response = await GET(ask("lat=1&lon=2&named=1"));
  expect((await response.json()).place).toBeNull();
});

it("does not ask for a town name it already has", async () => {
  fetchMock.mockResolvedValue(reply(forecast));
  await GET(ask("lat=1&lon=2"));
  expect(askedUrls().map((u) => u.host)).toEqual(["api.open-meteo.com"]);
});

it("refuses other sites and impossible positions, and reports a provider failure", async () => {
  expect((await GET(ask("lat=1&lon=2", { "sec-fetch-site": "cross-site" }))).status).toBe(403);
  expect((await GET(ask("lat=100&lon=2"))).status).toBe(400);
  expect((await GET(ask("lon=2"))).status).toBe(400);
  fetchMock.mockRejectedValue(new TypeError("offline"));
  expect((await GET(ask("lat=1&lon=2"))).status).toBe(502);
  fetchMock.mockResolvedValue(reply({ nonsense: true }));
  expect((await GET(ask("lat=1&lon=2"))).status).toBe(502);
});

it("searches places by name", async () => {
  fetchMock.mockResolvedValue(
    reply({
      results: [
        { name: "Kochi", latitude: 9.93, longitude: 76.26, admin1: "Kerala", country: "India" },
        { name: "Kōchi", latitude: 33.55, longitude: 133.53, country: "Japan" },
      ],
    }),
  );
  const search = (q: string) =>
    places.GET(new Request(`http://localhost/api/weather/places?q=${q}&lang=en`));
  const response = await search("Kochi");
  expect(await response.json()).toEqual({
    places: [
      { name: "Kochi", region: "Kerala, India", latitude: 9.93, longitude: 76.26 },
      { name: "Kōchi", region: "Japan", latitude: 33.55, longitude: 133.53 },
    ],
  });
  expect(askedUrls()[0]?.host).toBe("geocoding-api.open-meteo.com");
  expect((await search("K")).status).toBe(400);
});
