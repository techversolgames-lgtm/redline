import type { BootLayout } from "../features/order/store";
import type { ColorChoice, Configuration, KnobId, StyleChoice, StyleId } from "../features/configurator/types";

export const STYLES: StyleChoice[] = [
  {
    id: "half",
    label: "Two tone",
    detail: "One seam down the front and back. Left and right are each one colour.",
    url: "/models/styles/01-two-tone.glb",
  },
  {
    id: "axis",
    label: "2-panel front-to-back",
    detail: "True left and right panels with seams only on the front and back.",
    url: "/models/styles/2panel/01-two-tone.glb",
  },
  {
    id: "contrast",
    label: "Contrasting thread",
    detail: "Each leather half keeps the other half's thread colour.",
    url: "/models/styles/02-contrasting-thread.glb",
  },
  {
    id: "stripes",
    label: "Seam stripes",
    detail: "A coloured band on the seams, with thread along both edges.",
    url: "/models/styles/03-seam-stripes.glb",
  },
  {
    id: "racing",
    label: "Racing stripes",
    detail: "A pair of stripes down the boot, with thread along both edges.",
    url: "/models/styles/04-racing-stripes.glb",
  },
  {
    id: "piping",
    label: "Piping",
    detail: "A leather welt in the seam, without decorative stitching.",
    url: "/models/styles/05-piping.glb",
  },
  {
    id: "single",
    label: "Single stripe",
    detail: "One stripe down the boot, with thread along both edges.",
    url: "/models/styles/06_Single_Stripe.glb",
  },
];

export const STYLE_URLS = STYLES.map((style) => style.url);

export const KNOBS: { id: KnobId; label: string; detail: string; url: string }[] = [
  {
    id: "ivory",
    label: "Classic ivory",
    detail: "Ivory ball with a black six-speed pattern.",
    url: "/models/knobs/01-classic-ivory.glb",
  },
  {
    id: "billet",
    label: "Machined billet",
    detail: "Brushed metal ball with a grooved collar.",
    url: "/models/knobs/02-machined-billet.glb",
  },
  {
    id: "twin",
    label: "Twin-stripe",
    detail: "Black ball with red stripes and a red pattern.",
    url: "/models/knobs/03-twin-stripe.glb",
  },
];

export const KNOB_URLS = KNOBS.map((knob) => knob.url);

/** Chrome collar finisher shared by all shift-boot styles. */
export const BOOT_RING_URL = "/models/ring.glb";

export const HANDBRAKES: { id: StyleId; url: string }[] = [
  { id: "half", url: "/models/handbrakes/01-two-tone.glb" },
  { id: "axis", url: "/models/handbrakes/01-two-tone.glb" },
  { id: "contrast", url: "/models/handbrakes/02-contrasting-thread.glb" },
  { id: "stripes", url: "/models/handbrakes/03-seam-stripes.glb" },
  { id: "racing", url: "/models/handbrakes/04-racing-stripes.glb" },
  { id: "piping", url: "/models/handbrakes/05-piping.glb" },
  { id: "single", url: "/models/handbrakes/06-single-stripe.glb" },
];

export const HANDBRAKE_URLS = HANDBRAKES.map((item) => item.url);

export const LEATHER_COLORS: ColorChoice[] = [
  { id: "black", label: "Black", hex: "#161616" },
  { id: "red", label: "Red", hex: "#e10600" },
  { id: "tan", label: "Tan", hex: "#c8893a" },
  { id: "ivory", label: "Ivory", hex: "#f4efe4" },
  { id: "yellow", label: "Yellow", hex: "#ffe000" },
  { id: "white", label: "White", hex: "#f7f7f5" },
  { id: "blue", label: "Blue", hex: "#1554e0" },
  { id: "gray", label: "Gray", hex: "#6e737a" },
  { id: "green", label: "Green", hex: "#128a32" },
  { id: "silver", label: "Silver", hex: "#d5d8de" },
];

export const THREAD_COLORS: ColorChoice[] = [
  { id: "ivory", label: "Ivory", hex: "#f6f1e6" },
  { id: "white", label: "White", hex: "#f7f7f5" },
  { id: "black", label: "Black", hex: "#111111" },
  { id: "red", label: "Red", hex: "#e10600" },
  { id: "yellow", label: "Yellow", hex: "#ffe000" },
  { id: "blue", label: "Blue", hex: "#1554e0" },
  { id: "tan", label: "Tan", hex: "#c8893a" },
];

export const DEFAULT_CONFIGURATION: Configuration = {
  product: "shift",
  style: "half",
  knob: "ivory",
  ivoryGripId: "white",
  ivoryPatternId: "black",
  billetMetalId: "silver",
  billetGrooveId: "black",
  twinGripId: "black",
  twinLeftId: "red",
  twinRightId: "red",
  twinPatternId: "red",
  gripId: "black",
  metalId: "silver",
  buttonId: "black",
  trimId: "black",
  primaryId: "Black",
  secondaryId: "Tan",
  threadId: "Red",
  threadAccentId: "Black",
  accentId: "Red",
};

export function colorById(colors: ColorChoice[], id: string): ColorChoice {
  return colors.find((color) => color.id === id) ?? colors[0];
}

export function resolveColor(colors: ColorChoice[], id: string): ColorChoice {
  if (/^#[0-9a-fA-F]{6}$/.test(id)) {
    const named = colors.find((color) => color.hex.toLowerCase() === id.toLowerCase());
    return named ?? { id, label: "Custom", hex: id.toLowerCase() };
  }
  return colorById(colors, id);
}

export function styleById(id: StyleId): StyleChoice {
  return STYLES.find((style) => style.id === id) ?? STYLES[0];
}

/** True 2-panel (AXIS) shells — same StyleIds, different GLBs. */
const TWOPANEL_STYLE_URLS: Partial<Record<StyleId, string>> = {
  half: "/models/styles/2panel/01-two-tone.glb",
  axis: "/models/styles/2panel/01-two-tone.glb",
  contrast: "/models/styles/2panel/02-contrasting-thread.glb",
  stripes: "/models/styles/2panel/03-seam-stripes.glb",
  racing: "/models/styles/2panel/04-racing-stripes.glb",
  piping: "/models/styles/2panel/05-piping.glb",
  single: "/models/styles/2panel/06_Single_Stripe.glb",
};

export function styleUrlFor(id: StyleId, layout: BootLayout = "none") {
  if (layout === "AXIS" && TWOPANEL_STYLE_URLS[id]) return TWOPANEL_STYLE_URLS[id]!;
  return styleById(id).url;
}
