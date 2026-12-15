import { create } from "zustand";

export type Phase = "loading" | "lead" | "tour" | "studio";
export type TourStep = "style" | "leather" | "color" | "gear" | "knob" | "quote";
export type PanelTab = "style" | "leather" | "stitch" | "knob" | "summary";

export interface Lead {
  name: string;
  email: string;
  phone: string;
  quoteId: string;
}

const LEAD_KEY = "redline-lead";
const TOUR_KEY = "redline-tour";

export const TOUR_ORDER: TourStep[] = ["style", "leather", "color", "gear", "knob", "quote"];

export function tourBlocks(phase: Phase, step: TourStep, allowed: TourStep | TourStep[]) {
  if (phase !== "tour") return false;
  const list = Array.isArray(allowed) ? allowed : [allowed];
  return !list.includes(step);
}

function readLead(): Lead | null {
  try {
    const raw = sessionStorage.getItem(LEAD_KEY);
    return raw ? (JSON.parse(raw) as Lead) : null;
  } catch {
    return null;
  }
}

function tourDone() {
  try {
    return sessionStorage.getItem(TOUR_KEY) === "done";
  } catch {
    return false;
  }
}

interface StudioState {
  phase: Phase;
  step: TourStep;
  lead: Lead | null;
  quoteOpen: boolean;
  quoteSent: boolean;
  panelTab: PanelTab;
  view: "order" | "studio";
  finishLoading: () => void;
  submitLead: (lead: Omit<Lead, "quoteId">) => void;
  advanceTour: () => void;
  skipTour: () => void;
  openQuote: () => void;
  closeQuote: () => void;
  sendQuote: () => void;
  setPanelTab: (tab: PanelTab) => void;
  setView: (view: "order" | "studio") => void;
}

export const useStudio = create<StudioState>((set, get) => ({
  phase: "loading",
  step: "style",
  lead: null,
  quoteOpen: false,
  quoteSent: false,
  panelTab: "style",
  view: "order",
  finishLoading: () => {
    if (get().phase !== "loading") return;
    const lead = readLead();
    set({
      lead,
      phase: lead ? (tourDone() ? "studio" : "tour") : "lead",
    });
  },
  submitLead: (entry) => {
    const lead: Lead = { ...entry, quoteId: `RL-${Date.now().toString().slice(-6)}` };
    sessionStorage.setItem(LEAD_KEY, JSON.stringify(lead));
    set({ lead, phase: tourDone() ? "studio" : "tour", step: "style" });
  },
  advanceTour: () => {
    const index = TOUR_ORDER.indexOf(get().step);
    const next = TOUR_ORDER[index + 1];
    if (!next) {
      sessionStorage.setItem(TOUR_KEY, "done");
      set({ phase: "studio", quoteOpen: true });
      return;
    }
    set({ step: next });
  },
  skipTour: () => {
    sessionStorage.setItem(TOUR_KEY, "done");
    set({ phase: "studio" });
  },
  openQuote: () => set({ quoteOpen: true }),
  closeQuote: () => set({ quoteOpen: false }),
  sendQuote: () => set({ quoteSent: true }),
  setPanelTab: (panelTab) => set({ panelTab }),
  setView: (view) => set({ view }),
}));
