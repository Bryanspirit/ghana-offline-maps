import { useMemo, useRef, useState } from "react";
import { FaSearch, FaTimes } from "react-icons/fa";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import SEARCH_INDEX from "../data/searchIndex.json";

// Midpoint of a [minX, minY, maxX, maxY] bounding box.
const bboxCenter = ([minX, minY, maxX, maxY]) => [(minX + maxX) / 2, (minY + maxY) / 2];

const TYPE_BADGE = {
  Region: "bg-emerald-100 text-emerald-700",
  District: "bg-sky-100 text-sky-700",
  Hospital: "bg-rose-100 text-rose-700",
  Town: "bg-amber-100 text-amber-700",
  Neighborhood: "bg-violet-100 text-violet-700",
  Village: "bg-teal-100 text-teal-700",
};

/**
 * Fully offline search box. Filters a prebuilt local index (regions, districts,
 * hospitals) and flies the map to the chosen place — no network, no geocoding API.
 *
 * @param {object} props
 * @param {import("react").MutableRefObject} props.mapRef - ref holding the MapLibre map instance.
 * @param {(entry: object, center: [number, number]) => void} [props.onSelect] - called after
 *   the map moves to a chosen place, e.g. to open insights for the district it's in.
 */
const OfflineSearch = ({ mapRef, onSelect }) => {
  const mapboxgl = useMapboxGl();
  const markerRef = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const scored = [];
    for (const entry of SEARCH_INDEX) {
      const name = entry.name.toLowerCase();
      const idx = name.indexOf(q);
      if (idx === -1) continue;
      // Rank exact-prefix matches ahead of mid-string matches.
      scored.push({ entry, rank: idx === 0 ? 0 : 1 });
    }
    scored.sort((a, b) => a.rank - b.rank || a.entry.name.localeCompare(b.entry.name));
    return scored.slice(0, 8).map((s) => s.entry);
  }, [query]);

  const goTo = (entry) => {
    const map = mapRef.current;
    if (!map) return;

    const center = entry.center ?? bboxCenter(entry.bbox);

    if (entry.bbox) {
      // Framing a whole region/district: flatten to a clean top-down overview.
      map.fitBounds(entry.bbox, { padding: 60, maxZoom: 12, pitch: 0, bearing: 0, duration: 1200 });
    } else {
      // A single point (hospital/place): fly in tilted so the 3D buildings show.
      map.flyTo({ center, zoom: 16, pitch: 58, bearing: -20, duration: 1400, curve: 1.5 });
    }

    // Drop (or move) a single marker + popup at the selected place.
    if (markerRef.current) markerRef.current.remove();
    markerRef.current = new mapboxgl.Marker({ color: "#e11d48" })
      .setLngLat(center)
      .setPopup(new mapboxgl.Popup({ offset: 24 }).setHTML(
        `<strong>${entry.name}</strong><br/><span style="color:#6b7280">${entry.type} · ${entry.sub}</span>`
      ))
      .addTo(map)
      .togglePopup();

    setQuery(entry.name);
    setOpen(false);
    onSelect?.(entry, center);
  };

  const clear = () => {
    setQuery("");
    setOpen(false);
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  };

  const onKeyDown = (e) => {
    if (!results.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % results.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + results.length) % results.length); }
    else if (e.key === "Enter") { e.preventDefault(); goTo(results[active] ?? results[0]); }
    else if (e.key === "Escape") { setOpen(false); }
  };

  return (
    <div className="absolute top-3 left-3 z-10 w-80 max-w-[calc(100%-1.5rem)]">
      <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-lg ring-1 ring-black/10">
        <FaSearch className="text-gray-400 shrink-0" />
        <input
          type="text"
          value={query}
          placeholder="Search regions, districts, hospitals…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-gray-400"
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button onClick={clear} aria-label="Clear search" className="text-gray-400 hover:text-gray-700 shrink-0">
            <FaTimes />
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <ul className="mt-1 max-h-80 overflow-y-auto rounded-lg bg-white shadow-lg ring-1 ring-black/10">
          {results.map((entry, i) => (
            <li key={`${entry.type}-${entry.name}-${i}`}>
              <button
                onMouseEnter={() => setActive(i)}
                onClick={() => goTo(entry)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left ${i === active ? "bg-gray-100" : ""}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-gray-800">{entry.name}</span>
                  <span className="block truncate text-xs text-gray-500">{entry.sub}</span>
                </span>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${TYPE_BADGE[entry.type] ?? "bg-gray-100 text-gray-600"}`}>
                  {entry.type}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && query.trim().length >= 2 && results.length === 0 && (
        <div className="mt-1 rounded-lg bg-white px-3 py-2 text-sm text-gray-500 shadow-lg ring-1 ring-black/10">
          No matches found.
        </div>
      )}
    </div>
  );
};

export default OfflineSearch;
