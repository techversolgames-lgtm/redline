import { LEATHER_COLORS } from "./product";
import { LEATHER_MATERIALS, THREAD_MATERIALS, resolveListedColor } from "./materials";
import type { ColorChoice, ColorSlot, Configuration, KnobId } from "../features/configurator/types";

export const COLOR_FIELDS = {
  primary: "primaryId",
  secondary: "secondaryId",
  thread: "threadId",
  threadAccent: "threadAccentId",
  accent: "accentId",
  ivoryGrip: "ivoryGripId",
  ivoryPattern: "ivoryPatternId",
  billetMetal: "billetMetalId",
  billetGroove: "billetGrooveId",
  twinGrip: "twinGripId",
  twinLeft: "twinLeftId",
  twinRight: "twinRightId",
  twinPattern: "twinPatternId",
  grip: "gripId",
  metal: "metalId",
  button: "buttonId",
  trim: "trimId",
} as const satisfies Record<ColorSlot, keyof Configuration>;

const LEATHER_MESHES: Record<string, ColorSlot> = {
  Leather_Main: "primary",
  Leather_Accent: "secondary",
  Stripe: "accent",
  Stripe_Left: "accent",
  Stripe_Right: "accent",
  Piping: "accent",
};

const THREAD_MESHES: Record<string, ColorSlot> = {
  Thread_Main: "thread",
  Thread_On_Main: "thread",
  Thread_On_Accent: "threadAccent",
};

const MATERIAL_SLOTS = new Set<ColorSlot>(["primary", "secondary", "accent"]);

export function paletteFor(slot: ColorSlot): ColorChoice[] {
  if (slot === "thread" || slot === "threadAccent") return THREAD_MATERIALS;
  if (MATERIAL_SLOTS.has(slot)) return LEATHER_MATERIALS;
  return LEATHER_COLORS;
}

export function choiceFor(configuration: Configuration, slot: ColorSlot): ColorChoice {
  return resolveListedColor(paletteFor(slot), configuration[COLOR_FIELDS[slot]]);
}

export function slotAvailable(configuration: Configuration, slot: ColorSlot): boolean {
  const brake = configuration.product === "brake";
  const twoTone = configuration.style === "half" || configuration.style === "axis" || configuration.style === "contrast";
  if (slot === "grip" || slot === "metal" || slot === "button" || slot === "trim") return brake;
  if (slot === "secondary") return twoTone;
  if (slot === "thread") return configuration.style !== "piping";
  if (slot === "threadAccent") return configuration.style === "contrast";
  if (slot === "accent") return !twoTone;
  if (!brake && (slot === "ivoryGrip" || slot === "ivoryPattern")) return configuration.knob === "ivory";
  if (!brake && (slot === "billetMetal" || slot === "billetGroove")) return configuration.knob === "billet";
  if (!brake && (slot === "twinGrip" || slot === "twinLeft" || slot === "twinRight" || slot === "twinPattern")) {
    return configuration.knob === "twin";
  }
  if (brake && (slot === "ivoryGrip" || slot === "ivoryPattern" || slot === "billetMetal" || slot === "billetGroove" || slot === "twinGrip" || slot === "twinLeft" || slot === "twinRight" || slot === "twinPattern")) {
    return false;
  }
  return true;
}

export function slotLabel(configuration: Configuration, slot: ColorSlot): string {
  switch (slot) {
    case "primary":
      return configuration.style === "half" || configuration.style === "axis" || configuration.style === "contrast"
        ? "Main leather"
        : "Leather";
    case "secondary":
      return "Accent leather";
    case "thread":
      return configuration.style === "contrast" ? "Thread on main" : "Stitching";
    case "threadAccent":
      return "Thread on accent";
    case "accent":
      return configuration.style === "piping" ? "Piping" : configuration.style === "racing" ? "Racing stripes" : "Stripe";
    case "ivoryGrip":
    case "twinGrip":
      return "Grip";
    case "ivoryPattern":
    case "twinPattern":
      return "Shift pattern";
    case "billetMetal":
      return "Metal";
    case "billetGroove":
      return "Collar grooves";
    case "twinLeft":
      return "Left stripe";
    case "twinRight":
      return "Right stripe";
    case "grip":
      return "Grip";
    case "metal":
      return "Metal";
    case "button":
      return "Button";
    case "trim":
      return "Trim";
  }
}

export function slotForHit(meshName: string, materialName: string | undefined, knob: KnobId): ColorSlot | null {
  if (LEATHER_MESHES[meshName]) return LEATHER_MESHES[meshName];
  if (THREAD_MESHES[meshName]) return THREAD_MESHES[meshName];
  if (materialName === "Knob_Body") return knob === "twin" ? "twinGrip" : knob === "ivory" ? "ivoryGrip" : null;
  if (materialName === "Knob_Markings") return knob === "twin" ? "twinPattern" : knob === "ivory" ? "ivoryPattern" : null;
  if (materialName === "Knob_Stripe_Left") return "twinLeft";
  if (materialName === "Knob_Stripe_Right") return "twinRight";
  if (materialName === "Knob_Metal") return "billetMetal";
  if (materialName === "Knob_Grooves") return "billetGroove";
  if (meshName === "Grip") return "grip";
  if (meshName === "Metal") return "metal";
  if (meshName === "Button") return "button";
  if (meshName === "Trim") return "trim";
  return null;
}
