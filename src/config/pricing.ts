import type { Configuration, KnobId, StyleId } from "../features/configurator/types";
import { choiceFor, slotAvailable } from "./colors";
import type { ColorSlot } from "../features/configurator/types";
import { KNOBS, STYLES } from "./product";

export const STYLE_PRICE: Record<StyleId, number> = {
  half: 189,
  axis: 198,
  contrast: 214,
  stripes: 239,
  racing: 269,
  piping: 229,
  single: 249,
};

export const KNOB_PRICE: Record<KnobId, number> = {
  ivory: 48,
  billet: 86,
  twin: 64,
};

const CUSTOM_COLOR = 18;
const FIT_CHECK = 36;

const COLOR_SLOTS: ColorSlot[] = [
  "primary",
  "secondary",
  "thread",
  "threadAccent",
  "accent",
  "ivoryGrip",
  "ivoryPattern",
  "billetMetal",
  "billetGroove",
  "twinGrip",
  "twinLeft",
  "twinRight",
  "twinPattern",
];

export interface QuoteLine {
  label: string;
  detail: string;
  amount: number;
}

export interface Quote {
  lines: QuoteLine[];
  total: number;
}

export function money(amount: number) {
  const cents = Math.round(Math.abs(amount) * 100) % 100 !== 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(amount);
}

export function buildQuote(configuration: Configuration): Quote {
  const style = STYLES.find((item) => item.id === configuration.style) ?? STYLES[0];
  const knob = KNOBS.find((item) => item.id === configuration.knob) ?? KNOBS[0];
  const brake = configuration.product === "brake";
  const custom = COLOR_SLOTS.filter((slot) => slotAvailable(configuration, slot) && choiceFor(configuration, slot).label === "Custom").length;
  const lines: QuoteLine[] = brake
    ? [
        { label: style.label, detail: "Handbrake boot and pattern", amount: STYLE_PRICE[style.id] },
        { label: "Grip and release", detail: "Grip, button, collar and trim", amount: 42 },
        { label: "Pattern and fit check", detail: "Sample workshop fee", amount: FIT_CHECK },
      ]
    : [
        { label: style.label, detail: "Boot, hide and pattern", amount: STYLE_PRICE[style.id] },
        { label: knob.label, detail: "Knob, mounted", amount: KNOB_PRICE[knob.id] },
        { label: "Pattern and fit check", detail: "Sample workshop fee", amount: FIT_CHECK },
      ];
  if (custom > 0) {
    lines.push({
      label: custom === 1 ? "Custom colour" : `Custom colours × ${custom}`,
      detail: "Matched outside the sample book",
      amount: CUSTOM_COLOR * custom,
    });
  }
  return { lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
}
