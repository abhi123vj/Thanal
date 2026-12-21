export const dynamic = "force-dynamic";

/** Checks only the process. Browsers reach Firebase directly, not through here. */
export function GET() {
  return Response.json({ status: "ok" });
}
