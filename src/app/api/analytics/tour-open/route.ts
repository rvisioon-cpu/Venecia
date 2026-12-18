import { getDb } from "@/lib/db";
import { tourVisits } from "@/lib/db/schema";
import { isSameOriginTourVisit, parseTourVisit } from "@/lib/tour-visit";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (!isSameOriginTourVisit(origin, site, new URL(request.url).origin)) {
    return new Response(null, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  const raw = await request.text();
  if (raw.length > 256) return new Response(null, { status: 413 });
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  const event = parseTourVisit(parsed);
  if (!event) return new Response(null, { status: 400 });

  try {
    const db = await getDb();
    await db.insert(tourVisits).values({
      id: event.eventId,
      tourKey: event.tourKey,
      openedAt: Date.now(),
    }).onConflictDoNothing();
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
