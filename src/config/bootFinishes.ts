// Keys match the saved order form's FinishingColorCustom values.
// Stripe values are client leather IDs, in order looking at the front panel.
export const bootStripes: Record<string, readonly string[]> = {
  "M STRIPES": ["Grabber blue NAPPA", "Medium blue", "Red"],
  "NISMO STRIPES": ["Red", "White", "Medium gray"],
  "TRD STRIPES 1": ["White", "Red"],
  "TRD STRIPES 2": ["Red", "Orange", "Millenium yellow"],
  GERMANFLAG: ["Black", "Red", "Millenium yellow"],
  ITALIANFLAG: ["Lime green", "White", "Red"],
  "R-W-B-STRIPES": ["Red", "White", "Medium blue"],
};

const sky = "#64c9ff";
const blue = "#2247a3";
const red = "#ed2124";
export const zigzagThread: Record<string, string> = { "M-STITCH 5": blue };

// Signed distance from a sewn join (mm), negative on the left panel.
export const bootSeams: Record<string, readonly [number, string][]> = {
  ALPINA: [[-2.5, "#579dfb"], [2.5, "#20bc72"]],
  "M-STITCH 1": [[-6, sky], [-4, blue], [-2, red], [2, sky], [4, blue], [6, red]],
  "M-STITCH 2": [[-6, sky], [-4, blue], [-2, red], [2, red], [4, blue], [6, sky]],
  "M-STITCH 3": [[-6, sky], [-4, sky], [-2, blue], [2, blue], [4, red], [6, red]],
  "M-STITCH 4": [[-3, sky], [0, blue], [3, red]],
  "M-STITCH 5": [[-3, sky], [3, red]],
};

export const bootSpecialStyles = [
  ...Object.keys(bootSeams), "DIAMOND STITCHING", "BASEBALL", ...Object.keys(bootStripes),
];
