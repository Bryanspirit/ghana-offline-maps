import { useState } from "react";
import { FaLayerGroup, FaChevronDown, FaMapMarkerAlt } from "react-icons/fa";

// Default legend: the searchable place categories used on the General Map.
// Colors match the badges in OfflineSearch.
const DEFAULT_GROUPS = [
  {
    heading: "Searchable places",
    items: [
      { label: "Region", color: "#059669" },
      { label: "District", color: "#0284c7" },
      { label: "Town / City", color: "#d97706" },
      { label: "Neighborhood", color: "#7c3aed" },
      { label: "Village", color: "#0d9488" },
      { label: "Hospital", color: "#e11d48" },
    ],
    columns: 2,
  },
  {
    items: [
      { label: "Selected place", marker: true },
      { label: "3D buildings (by height)", gradient: "linear-gradient(90deg, #eef1f6, #808da3)" },
    ],
  },
];

// Renders the little symbol for one legend item.
const Symbol = ({ item }) => {
  if (item.marker) return <FaMapMarkerAlt className="shrink-0 text-rose-600" />;
  if (item.gradient) return <span className="h-3 w-5 shrink-0 rounded-sm" style={{ background: item.gradient }} />;
  if (item.swatch) return <span className="h-3 w-3.5 shrink-0 rounded-sm" style={{ backgroundColor: item.swatch }} />;
  return <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />;
};

/**
 * Professional, collapsible map legend overlaid on the map.
 *
 * @param {object} props
 * @param {string} [props.title]
 * @param {Array<{heading?: string, columns?: number, items: Array}>} [props.groups]
 */
const MapLegend = ({ title = "Legend", groups = DEFAULT_GROUPS }) => {
  const [open, setOpen] = useState(true);

  return (
    <div className="absolute bottom-6 right-3 z-10 w-60 max-w-[calc(100%-1.5rem)] overflow-hidden rounded-xl bg-white/95 shadow-xl ring-1 ring-black/10 backdrop-blur">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 border-b border-gray-100 px-3 py-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <FaLayerGroup className="text-gray-500" /> {title}
        </span>
        <FaChevronDown className={`text-gray-400 transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>

      {open && (
        <div className="px-3 py-2.5 space-y-2.5">
          {groups.map((group, gi) => (
            <div key={gi} className={gi > 0 ? "border-t border-gray-100 pt-2.5" : ""}>
              {group.heading && (
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  {group.heading}
                </p>
              )}
              <ul className={group.columns === 2 ? "grid grid-cols-2 gap-x-2 gap-y-1.5" : "space-y-1.5"}>
                {group.items.map((item, ii) => (
                  <li key={ii} className="flex items-center gap-1.5">
                    <Symbol item={item} />
                    <span className="truncate text-xs text-gray-700">{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MapLegend;
