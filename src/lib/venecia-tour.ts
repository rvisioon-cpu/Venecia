const origin = "https://venecia.cimaprince.com";
const valid = /^(edificio|[2-8]0[12])$/;
const previous = new Set([
  "7TGWk", "7TGWJ", "7TGWZ", "7TGWb", "7TGWH", "7TGWM", "7TGWg",
  "7TGWj", "7TGWs", "7TGW3", "7TGWB", "7TGy4", "7TGyp", "7TGyP",
]);

export function veneciaUrl(id?: string | null, floor?: string | null) {
  if (!id || !valid.test(id)) return "";
  const upper = /^8(01|02)$/.test(id) && /^(floor_)?9$/.test(floor || "");
  return origin + "/recorridos/" + id + (upper ? "#sala-de-estar" : "");
}

// Adaptar únicamente los enlaces heredados de este proyecto.
export function tourLink(value: string, id?: string | null, floor?: string | null) {
  if (!value) return value;
  let url: URL;
  try { url = new URL(value, origin); } catch { return value; }
  const collection = url.pathname.match(/^\/share\/collection\/([^/]+)\/?$/)?.[1];
  if (url.origin === "https://kuula.co" && collection && previous.has(collection))
    return veneciaUrl(id, floor) || value;
  const legacy = url.origin === "https://venecia.srv2057257.hstgr.cloud" && /^\/visor\/?$/.test(url.pathname);
  const unit = legacy ? url.searchParams.get("tour") : url.origin === origin
    ? url.pathname.match(/^\/recorridos\/([^/]+)\/?$/)?.[1] : null;
  if (!unit || !valid.test(unit)) return value;
  const result = new URL(veneciaUrl(unit, floor));
  if (url.searchParams.get("version") === "entregable") result.searchParams.set("version", "entregable");
  if (url.hash) result.hash = url.hash;
  return result.href;
}

export function viewerPath(value: string, empty = false) {
  let url: URL;
  try { url = new URL(tourLink(value), origin); } catch { return ""; }
  if (url.origin !== origin || !/^\/recorridos\/(edificio|[2-8]0[12])$/.test(url.pathname)) return "";
  if (empty) url.searchParams.set("version", "entregable");
  return url.pathname + url.search + url.hash;
}
