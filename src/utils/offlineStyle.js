import { layers, namedFlavor } from "@protomaps/basemaps";

/**
 * Builds a fully self-hosted MapLibre GL style — no network required.
 *
 * Everything it references is served locally from /public:
 *   - vector tiles: public/ghana.pmtiles           (read via the pmtiles:// protocol)
 *   - label fonts:  public/basemaps-assets/fonts    (glyphs)
 *   - map icons:    public/basemaps-assets/sprites   (sprites)
 *
 * @param {"light"|"dark"|"white"|"grayscale"|"black"} flavor - Protomaps color theme.
 */
// MapLibre v5 rejects relative sprite/glyph URLs, so anchor them to this site.
const ORIGIN = typeof window !== "undefined" ? window.location.origin : "";

// The basemap archive defaults to the local offline file; a hosted build can
// point at a copy on object storage instead (VITE_PMTILES_URL, absolute URL).
const configured = import.meta.env.VITE_PMTILES_URL;
const PMTILES_URL = configured
  ? configured.startsWith("/") ? `${ORIGIN}${configured}` : configured
  : `${ORIGIN}/ghana.pmtiles`;

export const buildOfflineStyle = (flavor = "light") => ({
  version: 8,
  glyphs: `${ORIGIN}/basemaps-assets/fonts/{fontstack}/{range}.pbf`,
  sprite: `${ORIGIN}/basemaps-assets/sprites/v4/${flavor}`,
  sources: {
    protomaps: {
      type: "vector",
      url: `pmtiles://${PMTILES_URL}`,
      attribution:
        '© <a href="https://openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank">Protomaps</a>',
    },
  },
  layers: layers("protomaps", namedFlavor(flavor), { lang: "en" }),
});

/** Theme names available offline (each has a matching sprite sheet). */
export const OFFLINE_FLAVORS = ["light", "dark", "white", "grayscale", "black"];
