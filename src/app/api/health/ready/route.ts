import { getPool } from "@/server/db/pool";
import { errorCode, log } from "@/server/log";

export const dynamic = "force-dynamic";

/** Also checks the database, so traffic waits until it can be served. */
export async function GET() {
  try {
    await getPool().query("select 1");
    return Response.json({ status: "ok" });
  } catch (error) {
    log("warn", "not_ready", { code: errorCode(error) });
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
