/**
 * A MapLibre control button that flips the camera between a flat 2D (top-down)
 * view and a tilted 3D view. Sits alongside the other map controls.
 *
 * Usage: map.addControl(new PitchToggleControl({ pitch: 58, bearing: -20 }));
 */
export class PitchToggleControl {
  constructor({ pitch = 58, bearing = -20 } = {}) {
    this._pitch = pitch;
    this._bearing = bearing;
  }

  onAdd(map) {
    this._map = map;

    const container = document.createElement("div");
    container.className = "maplibregl-ctrl maplibregl-ctrl-group";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = "Toggle 2D / 3D view";
    btn.style.fontWeight = "700";
    btn.style.fontSize = "11px";
    btn.style.color = "#1f2937";

    // Label shows what a click will switch TO: "3D" when currently flat, "2D" when tilted.
    const render = () => { btn.textContent = map.getPitch() > 5 ? "2D" : "3D"; };

    btn.addEventListener("click", () => {
      if (map.getPitch() > 5) {
        map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
      } else {
        map.easeTo({ pitch: this._pitch, bearing: this._bearing, duration: 600 });
      }
    });

    map.on("pitchend", render);
    map.on("moveend", render);
    render();

    container.appendChild(btn);
    this._container = container;
    this._render = render;
    return container;
  }

  onRemove() {
    if (this._map && this._render) {
      this._map.off("pitchend", this._render);
      this._map.off("moveend", this._render);
    }
    this._container?.parentNode?.removeChild(this._container);
    this._map = undefined;
  }
}
