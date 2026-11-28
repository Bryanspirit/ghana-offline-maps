const RADII_KM = [5, 10, 25, 50];

const pillClass = "rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700";

/**
 * "Analyse an area" controls for the Explore map: draw a free shape or drop a
 * radius circle, with step-by-step guidance while a drawing is in progress.
 *
 * @param {object} props
 * @param {ReturnType<import("../hooks/useAreaDraw").useAreaDraw>} props.draw
 * @param {number} props.radiusKm
 * @param {(km: number) => void} props.setRadiusKm
 */
const DrawTools = ({ draw, radiusKm, setRadiusKm }) => (
  <div className="mt-2.5 border-t border-slate-800 pt-2">
    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">Analyse an area</p>
    {draw.mode ? (
      <div className="space-y-1.5">
        <p className="text-[11px] leading-snug text-slate-300" role="status">
          {draw.mode === "polygon"
            ? draw.vertexCount < 3
              ? `Click on the map to add corners (${draw.vertexCount} so far).`
              : "Double-click, press Enter or click the first point to finish."
            : `Click the map to centre a ${radiusKm} km circle.`}
        </p>
        <div className="flex gap-1.5">
          {draw.mode === "polygon" && draw.vertexCount >= 3 && (
            <button type="button" onClick={draw.finish} className="rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white">
              Finish
            </button>
          )}
          <button type="button" onClick={draw.cancel} className={pillClass}>
            Cancel (Esc)
          </button>
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => draw.start("polygon")} className={pillClass}>
          ✎ Draw a shape
        </button>
        <span className="inline-flex items-center rounded-full bg-slate-800 pl-2.5 text-[11px] font-semibold text-slate-200">
          <button type="button" onClick={() => draw.start("circle")} className="py-1 hover:text-white">
            ◎ Radius
          </button>
          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            aria-label="Radius in kilometres"
            className="ml-1 rounded-full bg-slate-700 py-1 pl-1.5 pr-1 text-[11px] text-slate-100 outline-none"
          >
            {RADII_KM.map((r) => (
              <option key={r} value={r}>
                {r} km
              </option>
            ))}
          </select>
        </span>
      </div>
    )}
  </div>
);

export default DrawTools;
