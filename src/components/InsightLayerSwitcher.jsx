import { INSIGHT_LAYERS, LAYER_ORDER } from "../utils/insightLayers";

/**
 * Pill tabs for choosing which district insight layer the map paints.
 * Shared by the Insights and Explore maps so both offer the same layers.
 *
 * @param {object} props
 * @param {string|null} props.value - active INSIGHT_LAYERS id, or null for "Off"
 * @param {(id: string|null) => void} props.onChange
 * @param {boolean} [props.allowOff] - adds an "Off" tab that hides the choropleth
 */
const InsightLayerSwitcher = ({ value, onChange, allowOff = false }) => {
  const options = [...LAYER_ORDER.map((id) => ({ id, label: INSIGHT_LAYERS[id].tab })), ...(allowOff ? [{ id: null, label: "Off" }] : [])];

  return (
    <div role="tablist" aria-label="District insight layer" className="flex flex-wrap gap-1">
      {options.map(({ id, label }) => {
        const active = id === value;
        return (
          <button
            key={label}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold duration-100 ${
              active ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};

export default InsightLayerSwitcher;
