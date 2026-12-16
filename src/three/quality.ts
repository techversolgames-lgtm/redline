export type QualityTier = "high" | "medium" | "low";

export type Quality = {
  tier: QualityTier;
  dpr: [number, number] | number;
  antialias: boolean;
  shadows: boolean;
  contactShadows: boolean;
  castShadow: boolean;
  anisotropy: number;
  textureMax: number;
  wheelSides: number;
  wheelStep: number;
  spokeSides: number;
  spokeSteps: number;
};

function detectTier(): QualityTier {
  if (typeof navigator === "undefined") return "high";
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const narrow = typeof matchMedia === "function" && matchMedia("(max-width: 900px)").matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData || cores <= 4 || memory <= 4 || (coarse && narrow)) return "low";
  if (cores <= 6 || memory <= 6 || coarse || narrow) return "medium";
  return "high";
}

const PRESETS: Record<QualityTier, Quality> = {
  high: {
    tier: "high",
    dpr: [1, 1.75],
    antialias: true,
    shadows: true,
    contactShadows: true,
    castShadow: true,
    anisotropy: 8,
    textureMax: 512,
    wheelSides: 64,
    wheelStep: 2.1,
    spokeSides: 44,
    spokeSteps: 52,
  },
  medium: {
    tier: "medium",
    dpr: [1, 1.25],
    antialias: true,
    shadows: false,
    contactShadows: true,
    castShadow: false,
    anisotropy: 4,
    textureMax: 512,
    wheelSides: 48,
    wheelStep: 2.6,
    spokeSides: 32,
    spokeSteps: 40,
  },
  low: {
    tier: "low",
    dpr: 1,
    antialias: false,
    shadows: false,
    contactShadows: false,
    castShadow: false,
    anisotropy: 1,
    textureMax: 256,
    wheelSides: 32,
    wheelStep: 3.4,
    spokeSides: 24,
    spokeSteps: 28,
  },
};

let cached: Quality | null = null;

export function getQuality(): Quality {
  if (!cached) cached = PRESETS[detectTier()];
  return cached;
}
