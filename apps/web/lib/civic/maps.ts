export type MapsTarget = { name: string; address: string; lat: number | null; lng: number | null };

const MAPS_ORIGIN = "https://www.google.com";
const DIRECTIONS_PATH = "/maps/dir/";
const SEARCH_PATH = "/maps/search/";

// Google Maps URLs format: https://developers.google.com/maps/documentation/urls/get-started
function mapsUrl(path: string, params: Record<string, string>): string {
  const search = new URLSearchParams({ api: "1", ...params });
  return `${MAPS_ORIGIN}${path}?${search.toString()}`;
}

// Six decimals is about 0.1 m, more than a place pin needs; trailing zeros are dropped.
function formatCoordinate(value: number): string {
  return String(Number(value.toFixed(6)));
}

function cleanText(value: string): string {
  return value.trim();
}

export function directionsUrl(target: MapsTarget): string {
  const destination =
    target.lat !== null && target.lng !== null
      ? `${formatCoordinate(target.lat)},${formatCoordinate(target.lng)}`
      : [target.name, target.address].map(cleanText).filter(Boolean).join(", ");
  return mapsUrl(DIRECTIONS_PATH, { destination });
}

export function searchUrl(query: string, locality?: string): string {
  const text = [query, locality ?? "", "Kerala"].map(cleanText).filter(Boolean).join(", ");
  return mapsUrl(SEARCH_PATH, { query: text });
}

// Only the exact shapes the builders emit pass: one allowed parameter per path, no credentials, port or fragment.
const ALLOWED_PARAM_BY_PATH: Record<string, string> = {
  [DIRECTIONS_PATH]: "destination",
  [SEARCH_PATH]: "query",
};

export function isSafeMapsUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const allowedParam = ALLOWED_PARAM_BY_PATH[parsed.pathname];
  if (!allowedParam) return false;
  if (parsed.protocol !== "https:" || parsed.hostname !== "www.google.com") return false;
  if (parsed.username || parsed.password || parsed.port || parsed.hash) return false;

  const api = parsed.searchParams.getAll("api");
  if (api.length !== 1 || api[0] !== "1") return false;
  const value = parsed.searchParams.getAll(allowedParam);
  if (value.length !== 1 || cleanText(value[0] ?? "") === "") return false;
  return [...parsed.searchParams.keys()].every((key) => key === "api" || key === allowedParam);
}
