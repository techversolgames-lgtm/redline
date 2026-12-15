import { create } from "zustand";

export type Finishing = "none" | "QUADRUPLE" | "STRIPES" | "RACING" | "PIPING" | "CUSTOM";
export type BootLayout = "none" | "4-PANEL" | "AXIS";
export type Shipping = "DEFAULT" | "FEDEX";

export interface OrderState {
  make: string;
  model: string;
  qty: Record<string, number>;
  leather: string;
  secondary: string;
  thread: string;
  layout: BootLayout;
  finishing: Finishing;
  quad: string;
  stripe: string;
  racing: string;
  piping: string;
  custom: string;
  shiftmod: string;
  shipping: Shipping;
  phone: string;
  comment: string;
  drive: "LHD" | "RHD";
  embroidery: string;
  embroideryQty: string;
  pleats: string;
  padding: string;
  wheelpadding: string;
  wheeltype: string;
  wheelinstall: string;
  accents: string;
  seatbeltpads: string;
  lumbarpads: string;
  setMake: (make: string) => void;
  setModel: (model: string) => void;
  setQty: (sku: string, qty: number) => void;
  set: (partial: Partial<OrderState>) => void;
}

const INITIAL: Omit<OrderState, "setMake" | "setModel" | "setQty" | "set"> = {
  make: "",
  model: "",
  qty: {},
  leather: "Black",
  secondary: "None",
  thread: "Red",
  layout: "none",
  finishing: "none",
  quad: "Red",
  stripe: "Red",
  racing: "Red",
  piping: "Red",
  custom: "0",
  shiftmod: "0",
  shipping: "DEFAULT",
  phone: "",
  comment: "",
  drive: "LHD",
  embroidery: "No",
  embroideryQty: "1",
  pleats: "No",
  padding: "No",
  wheelpadding: "No",
  wheeltype: "WHEEL-IS-LEATHER",
  wheelinstall: "No",
  accents: "0",
  seatbeltpads: "0",
  lumbarpads: "0",
};

export const useOrder = create<OrderState>((set) => ({
  ...INITIAL,
  setMake: (make) => set({ make, model: "", qty: {} }),
  setModel: (model) => set({ model, qty: {} }),
  setQty: (sku, qty) => set((state) => ({ qty: { ...state.qty, [sku]: qty } })),
  set: (partial) => set(partial),
}));
