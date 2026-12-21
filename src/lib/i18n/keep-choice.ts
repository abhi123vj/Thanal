import { LANGUAGE_COOKIE_AGE } from "./language";

/**
 * Sets a choice's cookie from the server, because Safari keeps a cookie set by
 * a script for a week at most. It holds that choice and nothing else.
 */
export async function keepChoice(
  request: Request,
  cookie: string,
  isChoice: (value: unknown) => boolean,
): Promise<Response> {
  const value = (await request.text()).trim();
  if (!isChoice(value)) return new Response(null, { status: 400 });
  const response = new Response(null, { status: 204 });
  response.headers.append(
    "Set-Cookie",
    `${cookie}=${value}; Path=/; Max-Age=${LANGUAGE_COOKIE_AGE}; SameSite=Lax${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
  return response;
}
