export type StyleId = "half" | "axis" | "contrast" | "stripes" | "racing" | "piping" | "single";
export type ProductId = "shift" | "brake";
export type KnobId = "ivory" | "billet" | "twin";
export type ColorSlot =
  | "primary"
  | "secondary"
  | "thread"
  | "threadAccent"
  | "accent"
  | "ivoryGrip"
  | "ivoryPattern"
  | "billetMetal"
  | "billetGroove"
  | "twinGrip"
  | "twinLeft"
  | "twinRight"
  | "twinPattern"
  | "grip"
  | "metal"
  | "button"
  | "trim";

export interface ColorChoice {
  id: string;
  label: string;
  hex: string;
  texture?: string;
  stripe?: string;
  group?: string;
}

export interface StyleChoice {
  id: StyleId;
  label: string;
  detail: string;
  url: string;
}

export interface Configuration {
  product: ProductId;
  style: StyleId;
  knob: KnobId;
  ivoryGripId: string;
  ivoryPatternId: string;
  billetMetalId: string;
  billetGrooveId: string;
  twinGripId: string;
  twinLeftId: string;
  twinRightId: string;
  twinPatternId: string;
  gripId: string;
  metalId: string;
  buttonId: string;
  trimId: string;
  primaryId: string;
  secondaryId: string;
  threadId: string;
  threadAccentId: string;
  accentId: string;
}
