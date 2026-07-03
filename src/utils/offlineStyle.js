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
export const buildOfflineStyle = (flavor = "light") => ({
  version: 8,
  glyphs: "/basemaps-assets/fonts/{fontstack}/{range}.pbf",
  sprite: `/basemaps-assets/sprites/v4/${flavor}`,
  sources: {
    protomaps: {
      type: "vector",
      url: "pmtiles:///ghana.pmtiles",
      attribution:
        '© <a href="https://openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank">Protomaps</a>',
    },
  },
  layers: layers("protomaps", namedFlavor(flavor), { lang: "en" }),
});

/** Theme names available offline (each has a matching sprite sheet). */
export const OFFLINE_FLAVORS = ["light", "dark", "white", "grayscale", "black"];
