import { INSIGHT_LAYERS, LAYER_ORDER } from "../utils/insightLayers";

const GROUPS = [...new Set(LAYER_ORDER.map((id) => INSIGHT_LAYERS[id].group))];

/**
 * Pill tabs for choosing which district layer the map paints, grouped
 * (Finance / People). Shared by the Insights and Explore maps.
 *
 * @param {object} props
 * @param {string|null} props.value - active INSIGHT_LAYERS id, or null for "Off"
 * @param {(id: string|null) => void} props.onChange
 * @param {boolean} [props.allowOff] - adds an "Off" tab that hides the choropleth
 */
const InsightLayerSwitcher = ({ value, onChange, allowOff = false }) => {
  const pill = (id, label) => {
    const active = id === value;
    return (
      <button
        key={label}
        type="button"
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
  };

  return (
    <div role="tablist" aria-label="District data layer" className="space-y-1.5">
      {GROUPS.map((group) => (
        <div key={group} className="flex flex-wrap items-center gap-1">
          <span className="w-14 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{group}</span>
          {LAYER_ORDER.filter((id) => INSIGHT_LAYERS[id].group === group).map((id) => pill(id, INSIGHT_LAYERS[id].tab))}
        </div>
      ))}
      {allowOff && (
        <div className="flex items-center gap-1">
          <span className="w-14 shrink-0" />
          {pill(null, "Off")}
        </div>
      )}
    </div>
  );
};

export default InsightLayerSwitcher;
