import { useEffect, useRef, useState } from "react";

// Validated with the dataviz palette checker (light surface): blue/orange pass
// all-pairs CVD and normal-vision separation. Orange is < 3:1 on white, so
// Ghana is always direct-labelled and the page ships a table view.
export const COLORS = {
  ghana: "#f47230",
  peer: "#257de0",
  context: "#c9ced6",
  positive: "#257de0",
  negative: "#ec4647",
  grid: "#eef0f3",
  axis: "#9aa3af",
  text: "#1f2937",
  textMuted: "#6b7280",
};

/** Tracks an element's rendered width so SVG charts can lay out responsively. */
export const useElementWidth = (fallback = 600) => {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.floor(entry.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
};

export const formatValue = (value, unit, { signed = false } = {}) => {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const v = Number(value);
  const sign = signed && v > 0 ? "+" : "";
  if (unit === "%") return `${sign}${v.toFixed(1)}%`;
  if (unit === "pts") return `${sign}${v.toFixed(1)} pts`;
  if (unit === "$") return `$${Math.round(v).toLocaleString()}`;
  return `${sign}${v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)}`;
};

/** Evenly spaced "nice" ticks for a linear domain. */
export const linearTicks = (min, max, count = 5) => {
  const span = max - min || 1;
  const step = 10 ** Math.floor(Math.log10(span / count));
  const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => span / s <= count) ?? step * 10;
  const start = Math.ceil(min / nice) * nice;
  const ticks = [];
  for (let t = start; t <= max + 1e-9; t += nice) ticks.push(Number(t.toFixed(10)));
  return ticks;
};

/** Powers-of-ten-ish ticks (1, 2, 5 per decade) inside a positive log domain. */
export const logTicks = (min, max) => {
  const ticks = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e += 1) {
    [1, 2, 5].forEach((m) => {
      const t = m * 10 ** e;
      if (t >= min && t <= max) ticks.push(t);
    });
  }
  return ticks.length > 8 ? ticks.filter((t) => Math.log10(t) % 1 === 0) : ticks;
};
