import { INSIGHT_LAYERS } from "../utils/insightLayers";

/**
 * Hover label for a district: name, its band, and the active layer's actual
 * value (e.g. "1,234 people/km²"). Shared by the Insights and Explore maps.
 */
const DistrictHoverTip = ({ hoverInfo, layerId }) => {
  if (!hoverInfo) return null;
  const layer = layerId ? INSIGHT_LAYERS[layerId] : null;
  return (
    <div
      className="absolute z-10 max-w-xs rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-1.5 text-xs text-slate-100 shadow-xl pointer-events-none"
      style={{ left: hoverInfo.x + 14, top: hoverInfo.y + 14 }}
    >
      <p>
        <span className="font-semibold">{hoverInfo.name}</span>
        {layer && hoverInfo.band && (
          <span className="ml-2 text-[10px] font-bold uppercase" style={{ color: layer.colors[hoverInfo.band] }}>
            {layer.bandLabel[hoverInfo.band]} {layer.bandSuffix}
          </span>
        )}
      </p>
      {layer && hoverInfo.value != null && Number.isFinite(hoverInfo.value) && (
        <p className="text-slate-300">{layer.format(hoverInfo.value)}</p>
      )}
      <p className="text-[10px] text-slate-500">Click for full insights</p>
    </div>
  );
};

export default DistrictHoverTip;
