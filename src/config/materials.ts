import swatches from "../data/swatches.json";
import type { ColorChoice } from "../features/configurator/types";

export const LEATHER_MATERIALS: ColorChoice[] = swatches.leathers.map((item) => ({
  id: item.id,
  label: item.label,
  hex: item.hex,
  group: item.group,
  texture: item.swatch,
  stripe: item.stripe,
}));

export const THREAD_MATERIALS: ColorChoice[] = swatches.threads.map((item) => ({
  id: item.id,
  label: item.label,
  hex: item.hex,
  texture: item.swatch,
}));

export function materialById(materials: ColorChoice[], id: string) {
  return materials.find((material) => material.id === id);
}

const LEGACY_IDS: Record<string, string> = {
  black: "Black",
  red: "Red",
  tan: "Tan",
  ivory: "Cream",
  yellow: "Millenium yellow",
  white: "White",
  blue: "Medium blue",
  gray: "Medium gray",
  green: "Dark green",
  silver: "Light gray",
};

export function resolveListedColor(colors: ColorChoice[], id: string): ColorChoice {
  if (/^#[0-9a-fA-F]{6}$/.test(id)) {
    const named = colors.find((color) => color.hex.toLowerCase() === id.toLowerCase());
    return named ?? { id, label: "Custom", hex: id.toLowerCase() };
  }
  const direct = colors.find((color) => color.id === id);
  if (direct) return direct;
  const legacy = LEGACY_IDS[id];
  if (legacy) {
    const mapped = colors.find((color) => color.id === legacy);
    if (mapped) return mapped;
  }
  return colors[0];
}
