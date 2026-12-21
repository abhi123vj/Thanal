import { expect, it } from "vitest";
import { condition, coordinatesSchema, degrees, prefersFahrenheit } from "./weather";

it("rounds coordinates to about a kilometre, and refuses impossible ones", () => {
  expect(coordinatesSchema.parse({ latitude: "9.93123", longitude: "76.26734" })).toEqual({
    latitude: 9.93,
    longitude: 76.27,
  });
  expect(coordinatesSchema.safeParse({ latitude: "91", longitude: "0" }).success).toBe(false);
  expect(coordinatesSchema.safeParse({ latitude: "x", longitude: "0" }).success).toBe(false);
});

it("groups weather codes into what people would say", () => {
  expect([0, 1, 2, 3, 45, 53, 63, 81, 73, 95, 99].map(condition)).toEqual([
    "clear", "clear", "partlyCloudy", "cloudy", "fog", "drizzle", "rain", "rain", "snow",
    "thunder", "thunder",
  ]);
});

it("shows Fahrenheit only where people read it", () => {
  expect(prefersFahrenheit(["en-US"])).toBe(true);
  expect(prefersFahrenheit(["en-GB", "en-US"])).toBe(false);
  expect(prefersFahrenheit(["ml-IN"])).toBe(false);
  expect(prefersFahrenheit(["en"])).toBe(false);
  expect(prefersFahrenheit([])).toBe(false);
  expect(degrees(24.6, false)).toBe(25);
  expect(degrees(25, true)).toBe(77);
});
