import { type NextRequest, NextResponse } from "next/server";
import { isLocale, LANGUAGE_COOKIE, LANGUAGE_COOKIE_AGE } from "@/lib/i18n/language";
import { getFirebaseSettings } from "@/server/env";
import { contentSecurityPolicy, STATIC_HEADERS } from "@/server/security-headers";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const settings = getFirebaseSettings();
  const csp = contentSecurityPolicy(nonce, {
    ...settings,
    isDev: process.env.NODE_ENV === "development",
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  for (const [name, value] of Object.entries(STATIC_HEADERS)) response.headers.set(name, value);
  // Renewed on every visit, so a language chosen once is not forgotten (Safari
  // ends a cookie set by a script after a week).
  const language = request.cookies.get(LANGUAGE_COOKIE)?.value;
  if (isLocale(language) && request.method === "GET") {
    response.cookies.set(LANGUAGE_COOKIE, language, {
      path: "/",
      maxAge: LANGUAGE_COOKIE_AGE,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
