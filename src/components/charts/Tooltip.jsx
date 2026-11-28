/** Floating tooltip positioned inside a `relative` chart wrapper. */
const Tooltip = ({ tip }) => {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none absolute z-10 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-xl"
      style={{ left: tip.x, top: tip.y, transform: "translate(-50%, calc(-100% - 10px))" }}
    >
      <p className="font-semibold">{tip.title}</p>
      {tip.lines.map((line) => (
        <p key={line} className="text-slate-300">
          {line}
        </p>
      ))}
    </div>
  );
};

export default Tooltip;
