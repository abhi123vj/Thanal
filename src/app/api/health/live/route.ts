export const dynamic = "force-dynamic";

/** Checks only the process, so a database outage does not restart the app. */
export function GET() {
  return Response.json({ status: "ok" });
}
