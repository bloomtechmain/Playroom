import { requireActor } from "@/server/auth";
import { handler } from "@/server/http";
import { housekeeping } from "@/server/services/admin";
import { loadState } from "@/server/state";

export const GET = handler(async (req) => {
  const actor = await requireActor();
  await housekeeping();
  // ?since=<rev>: only what changed after the revision this screen already has
  const since = req.nextUrl.searchParams.get("since");
  const body = JSON.stringify(await loadState(actor, since && /^\d+$/.test(since) ? Number(since) : undefined));
  // the full data set is MBs of JSON (sent at sign-in and page load): Next compresses it for the browser.
  // It must not be gzipped here as well — since Next 16.5 that gzips it twice and the browser can't read it.
  return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
});
