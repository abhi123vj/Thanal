import { isLocale, LANGUAGE_COOKIE, LANGUAGE_COOKIE_AGE } from "@/lib/i18n/language";

export const dynamic = "force-dynamic";

/**
 * Sets the language cookie from the server, because Safari keeps a cookie set
 * by a script for a week at most. It holds a language and nothing else.
 */
export async function PUT(request: Request) {
  const locale = (await request.text()).trim();
  if (!isLocale(locale)) return new Response(null, { status: 400 });
  const response = new Response(null, { status: 204 });
  response.headers.append(
    "Set-Cookie",
    `${LANGUAGE_COOKIE}=${locale}; Path=/; Max-Age=${LANGUAGE_COOKIE_AGE}; SameSite=Lax${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}
