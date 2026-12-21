// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SessionUser } from "@/features/auth/data/session";
import { HomeHeader } from "./home-header";

const session = vi.hoisted(() => ({ current: null as SessionUser | null }));
vi.mock("@/features/auth/components/session-provider", () => ({
  useSession: () => session.current,
}));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a">) => <a {...props} />,
}));

const user = (change: Partial<SessionUser> = {}): SessionUser => ({
  id: "u", email: "asha@example.com", emailVerified: true, hasPassword: true, hasGoogle: false,
  displayName: "Asha Menon", photoUrl: null, createdAt: null, ...change,
});

// Built from local time, so it is 22:00 wherever the tests run.
const evening = new Date(2026, 11, 22, 19, 30);
const night = new Date(2026, 11, 22, 22, 0);

const fetchMock = vi.fn<typeof fetch>();
const position = vi.fn<(ok: PositionCallback, fail: PositionErrorCallback) => void>();
let permission: PermissionState = "prompt";

const forecast = { temperature: 27.4, feelsLike: 30, code: 2, isDay: false, place: "Kochi" };
const reply = (body: unknown, status = 200) => Response.json(body, { status });
const coordsAt = (latitude: number, longitude: number) => (ok: PositionCallback) =>
  ok({ coords: { latitude, longitude } } as GeolocationPosition);
const refused = (_: PositionCallback, fail: PositionErrorCallback) =>
  fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);

beforeEach(() => {
  localStorage.clear();
  session.current = user();
  permission = "prompt";
  fetchMock.mockReset();
  position.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: position },
  });
  // Celsius. jsdom says en-US, which reads Fahrenheit.
  Object.defineProperty(navigator, "languages", { configurable: true, value: ["en-IN"] });
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: async () => ({ state: permission }) },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// The weather is stamped with the real clock, so its tests use the real time.
const header = (now = new Date(), duringAttack = false) =>
  render(<HomeHeader now={now} duringAttack={duringAttack} />);

it("greets by the first name, the time of day and today's date", () => {
  const { rerender } = header(evening);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Good evening, Asha");
  expect(screen.getByText("Tuesday, 22 December")).toBeTruthy();
  // Home moves `now` on every minute.
  rerender(<HomeHeader now={night} duringAttack={false} />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Good night, Asha");
});

it("greets without a name when the account has none, and shows initials", () => {
  session.current = user({ displayName: null });
  header(evening);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Good evening");
  expect(screen.getByRole("button", { name: "Your profile" }).querySelector("[aria-hidden]")?.textContent).toBe("A");
});

it("asks for the location once on opening, then shows the weather there", async () => {
  position.mockImplementation(coordsAt(9.931234, 76.267345));
  fetchMock.mockResolvedValue(reply(forecast));
  header();
  expect(position).toHaveBeenCalledTimes(1);

  const weather = await screen.findByRole("button", {
    name: "Weather: 27° Partly cloudy, Kochi. Change place",
  });
  expect(weather.textContent).toContain("27°");
  // Rounded before it leaves the device, and kept only here.
  expect(String(fetchMock.mock.lastCall?.[0])).toBe(
    "/api/weather?lat=9.93&lon=76.27&lang=en&named=1",
  );
  expect(JSON.parse(localStorage.getItem("thanal:weather-place") ?? "")).toEqual({
    kind: "device", latitude: 9.93, longitude: 76.27,
  });
});

it("asks by itself only once on this device", async () => {
  position.mockImplementation(refused);
  header();
  await screen.findByRole("button", { name: "Show local weather" });
  cleanup();
  header();
  expect(position).toHaveBeenCalledTimes(1);
});

it("does not ask by itself once a choice was made, even to stop", () => {
  localStorage.setItem("thanal:weather-asked", "true");
  header();
  expect(position).not.toHaveBeenCalled();
});

it("offers a town search when the location is refused", async () => {
  position.mockImplementation(refused);
  fetchMock.mockImplementation(async (url) =>
    String(url).startsWith("/api/weather/places")
      ? reply({ places: [{ name: "Thrissur", region: "Kerala, India", latitude: 10.52, longitude: 76.21 }] })
      : reply({ ...forecast, place: null, code: 63 }),
  );
  header();
  // Home's own question is refused: it stays quiet, and offers the button.
  const offer = await screen.findByRole("button", { name: "Show local weather" });
  expect(screen.queryByText("Location is off")).toBeNull();
  await userEvent.click(offer);

  const sheet = await screen.findByRole("dialog", { name: "Weather location" });
  expect(within(sheet).getByRole("alert").textContent).toMatch(/not allowed to use your location/);
  await userEvent.type(within(sheet).getByLabelText("Town or city"), "Thris");
  await userEvent.click(await within(sheet).findByRole("button", { name: "Thrissur, Kerala, India" }));

  expect(
    await screen.findByRole("button", { name: "Weather: 27° Rain, Thrissur. Change place" }),
  ).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  // The chosen town's name is known, so none is asked for.
  expect(String(fetchMock.mock.lastCall?.[0])).toBe("/api/weather?lat=10.52&lon=76.21&lang=en");
});

it("shows the chosen place's weather on return, and can stop it", async () => {
  localStorage.setItem(
    "thanal:weather-place",
    JSON.stringify({ kind: "manual", place: { name: "Thrissur", region: null, latitude: 10.52, longitude: 76.21 } }),
  );
  fetchMock.mockResolvedValue(reply({ ...forecast, place: null }));
  header();
  expect(screen.getByText("Finding the weather")).toBeTruthy();
  await userEvent.click(await screen.findByRole("button", { name: /^Weather: .*Thrissur/ }));
  await userEvent.click(screen.getByRole("button", { name: "Stop showing weather" }));
  expect(screen.getByRole("button", { name: "Show local weather" })).toBeTruthy();
  expect(localStorage.getItem("thanal:weather-place")).toBeNull();
});

it("says so when the weather cannot be loaded, and tries again", async () => {
  localStorage.setItem(
    "thanal:weather-place",
    JSON.stringify({ kind: "manual", place: { name: "Thrissur", region: null, latitude: 10.52, longitude: 76.21 } }),
  );
  fetchMock.mockResolvedValueOnce(reply({ error: "unavailable" }, 502));
  header();
  await userEvent.click(await screen.findByRole("button", { name: "Weather unavailable" }));
  fetchMock.mockResolvedValueOnce(reply({ ...forecast, place: null }));
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Showing the weather for Thrissur.")).toBeTruthy();
  expect(screen.queryByText("Weather unavailable", { selector: "span" })).toBeNull();
});

it("refreshes the device's position without asking when permission is granted", async () => {
  permission = "granted";
  localStorage.setItem("thanal:weather-place", JSON.stringify({ kind: "device", latitude: 1, longitude: 2 }));
  position.mockImplementation(coordsAt(9.93, 76.27));
  fetchMock.mockResolvedValue(reply(forecast));
  header();
  await screen.findByRole("button", { name: /^Weather: .*Kochi/ });
  expect(String(fetchMock.mock.lastCall?.[0])).toContain("lat=9.93&lon=76.27");
});

it("forgets the device's position once permission is withdrawn", async () => {
  permission = "denied";
  localStorage.setItem("thanal:weather-place", JSON.stringify({ kind: "device", latitude: 1, longitude: 2 }));
  header();
  await screen.findByRole("button", { name: /Location is off/ });
  expect(fetchMock).not.toHaveBeenCalled();
  expect(localStorage.getItem("thanal:weather-place")).toBeNull();
});

it("offers nothing new during an attack", () => {
  header(evening, true);
  expect(screen.queryByRole("button", { name: "Show local weather" })).toBeNull();
  // Nor is the location asked for.
  expect(position).not.toHaveBeenCalled();
});
