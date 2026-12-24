// Oak Lodge Garden — palette.js
// Seasonal palette switcher. Replaces the Design-tool tweaks-panel.
// No external dependencies, no edit-mode protocol.

const PALETTES = [
  { id: "spring", label: "Spring", mark: "⌁" },
  { id: "summer", label: "Summer", mark: "☀" },
  { id: "autumn", label: "Autumn", mark: "⌇" },
  { id: "winter", label: "Winter", mark: "❄" },
  { id: "night",  label: "Night", mark: "☾" },
];

// Persist the chosen palette across sessions
function loadPalette() {
  try { const id = localStorage.getItem("oak-palette"); return PALETTES.some(p => p.id === id) ? id : "spring"; } catch { return "spring"; }
}
function savePalette(id) {
  try { localStorage.setItem("oak-palette", id); } catch {}
}

// Apply palette to the document root
function applyPalette(id) {
  document.documentElement.dataset.palette = id;
  savePalette(id);
}

// Initialise on load
applyPalette(loadPalette());

// ── React component ──────────────────────────────────────────────────────────
function PaletteSwitcher({ active, onChange }) {
  const choose = (id) => {
    applyPalette(id);
    if (onChange) onChange(id);
  };

  return (
    <div className="palette-switcher" role="group" aria-label="Reading palette">
      {PALETTES.map((p) => (
        <button
          key={p.id} data-season={p.id}
          className={"pal-btn" + (active === p.id ? " is-on" : "")}
          onClick={() => choose(p.id)}
          title={`${p.label} palette`}
          aria-label={`${p.label} palette`}
          aria-pressed={active === p.id}
        >
          <span className="pal-mark" aria-hidden="true">{p.mark}</span>
          <span className="sr-only">{p.label}</span>
        </button>
      ))}
    </div>
  );
}

window.loadPalette = loadPalette;
window.applyPalette = applyPalette;
window.PaletteSwitcher = PaletteSwitcher;
