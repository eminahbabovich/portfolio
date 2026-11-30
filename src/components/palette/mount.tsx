// Loaded on first open (see PaletteTrigger.astro), so React and cmdk stay out of the first load.
import { createRoot } from "react-dom/client";
import type { PaletteData } from "../../lib/palette";
import { OPEN_PALETTE_EVENT } from "../../lib/events";
import { CommandPalette } from "./CommandPalette";

let mounted = false;

export function openPalette(): void {
  if (mounted) {
    document.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
    return;
  }
  const json = document.getElementById("palette-data")?.textContent;
  if (!json) return;
  const data = JSON.parse(json) as PaletteData;
  const container = document.createElement("div");
  document.body.appendChild(container);
  createRoot(container).render(<CommandPalette data={data} />);
  mounted = true;
}
