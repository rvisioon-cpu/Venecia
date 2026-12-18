const TOUR_KEY = /^(edificio|[2-8]0[12])$/;
const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseTourVisit(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { tourKey, eventId } = value as Record<string, unknown>;
  if (typeof tourKey !== "string" || !TOUR_KEY.test(tourKey)
    || typeof eventId !== "string" || !EVENT_ID.test(eventId)) return null;
  return { tourKey, eventId: eventId.toLowerCase() };
}
