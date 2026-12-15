import { create } from "zustand";
import { COLOR_FIELDS } from "../../config/colors";
import { DEFAULT_CONFIGURATION } from "../../config/product";
import type { ColorSlot, Configuration, KnobId, ProductId, StyleId } from "./types";

interface ConfiguratorState {
  configuration: Configuration;
  colorTarget: ColorSlot | null;
  preview: { slot: ColorSlot; value: string } | null;
  revision: number;
  setStyle: (style: StyleId) => void;
  setKnob: (knob: KnobId) => void;
  setProduct: (product: ProductId) => void;
  patch: (partial: Partial<Configuration>) => void;
  setColor: (slot: ColorSlot, value: string) => void;
  openColor: (slot: ColorSlot) => void;
  closeColor: () => void;
  showPreview: (slot: ColorSlot, value: string) => void;
  hidePreview: () => void;
  reset: () => void;
  gear: string;
  setGear: (gear: string) => void;
}

export const useConfigurator = create<ConfiguratorState>((set) => ({
  configuration: DEFAULT_CONFIGURATION,
  colorTarget: null,
  preview: null,
  revision: 0,
  setStyle: (style) =>
    set((state) => ({ configuration: { ...state.configuration, style }, revision: state.revision + 1 })),
  setKnob: (knob) =>
    set((state) => ({ configuration: { ...state.configuration, knob }, revision: state.revision + 1 })),
  setProduct: (product) =>
    set((state) => ({ configuration: { ...state.configuration, product }, preview: null })),
  patch: (partial) =>
    set((state) => ({
      configuration: { ...state.configuration, ...partial },
      revision: state.revision + 1,
    })),
  setColor: (slot, value) =>
    set((state) => ({
      configuration: { ...state.configuration, [COLOR_FIELDS[slot]]: value },
      revision: state.revision + 1,
    })),
  openColor: (slot) => set((state) => ({ colorTarget: slot, revision: state.revision + 1 })),
  closeColor: () => set({ colorTarget: null }),
  showPreview: (slot, value) => set({ preview: { slot, value } }),
  hidePreview: () => set({ preview: null }),
  reset: () => set({ configuration: DEFAULT_CONFIGURATION, colorTarget: null, preview: null }),
  gear: "N",
  setGear: (gear) => set((state) => (state.gear === gear ? state : { gear, revision: state.revision + 1 })),
}));
