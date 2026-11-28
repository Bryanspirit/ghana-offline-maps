// Every frontend data request goes through apiUrl(). Normally it returns the
// live API path. In a static build (VITE_STATIC_DATA=true, used for hosting
// without a backend) it maps the same request onto a pre-exported JSON file
// in public/static-api/, written by `npm --prefix server run export:static`.

export const STATIC_DATA = import.meta.env.VITE_STATIC_DATA === "true";

/** File-name-safe version of a district or region name. Must match server/src/exportStatic.js. */
export const slug = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Maps a live API path (with query string) to its static JSON file.
 * Exported for tests; returns null for paths that have no static copy.
 */
export const staticPathFor = (path) => {
  const url = new URL(path, "http://x");
  const q = url.searchParams;
  switch (url.pathname) {
    case "/api/districts/summary":
      return `/static-api/districts/summary/${slug(q.get("model") || "food_security_signal_v1")}.json`;
    case "/api/districts/finance":
      return "/static-api/districts/finance.json";
    case "/api/districts/indicator":
      return `/static-api/districts/indicator/${slug(q.get("code"))}${q.get("year") ? `-${q.get("year")}` : ""}.json`;
    case "/api/districts/insights":
      return `/static-api/districts/insights/${slug(q.get("region"))}--${slug(q.get("name"))}.json`;
    case "/api/models/finance":
      return "/static-api/models/finance.json";
    case "/api/countries":
      return "/static-api/countries.json";
    default:
      return null;
  }
};

export const apiUrl = (path) => (STATIC_DATA ? staticPathFor(path) ?? path : path);
