import { CatmullRomCurve3, Group, MathUtils, Mesh, MeshStandardMaterial, TubeGeometry, Vector3 } from "three";
import { bootSeams, bootStripes, zigzagThread } from "../config/bootFinishes";
import { LEATHER_MATERIALS, resolveListedColor, THREAD_MATERIALS } from "../config/materials";
import { threadPaintId } from "../config/orderScene";
import type { OrderState } from "../features/order/store";
import { StitchBatch } from "./bootStitches";
import { getQuality } from "./quality";
import { swatchTexture } from "./swatchTextures";
import { loft, wheelBody, wheelSpokes } from "./wheelBody";

// Pattern coordinates in mm: s follows the wheel clockwise from 12 o'clock;
// v wraps around the grip, with zero at the inner hand-laced seam.
const R = 173;
const HALF = Math.PI * R;
const pitch = 32;

type Panel = { from: number; to: number; side: "main" | "accent"; marker?: string };

function coverPanels(order: OrderState, four: boolean): Panel[] {
  let marker: readonly string[] = [];
  if (order.finishing === "STRIPES") marker = [order.stripe];
  if (order.finishing === "RACING") marker = [order.racing, order.leather, order.racing];
  if (order.finishing === "CUSTOM") marker = bootStripes[order.custom] ?? [];
  const widths = marker.map((_, i) => (marker.length === 1 ? 16 : order.finishing === "RACING" && i === 1 ? 6 : 10));
  // Side grip panels sit around 3 and 9 o'clock, matching the two-tone C7 / A6 wraps.
  const top = 0.9 * R;
  const low = (four ? 2.55 : 2.2) * R;
  let s = -widths.reduce((a, b) => a + b, 0) / 2;
  const panels: Panel[] = [
    { from: -HALF, to: -low, side: "main" },
    { from: -low, to: -top, side: "accent" },
    { from: -top, to: marker.length ? s : top, side: "main" },
  ];
  marker.forEach((id, i) => {
    panels.push({ from: s, to: s + widths[i], side: "main", marker: id === "none" ? order.leather : id });
    s += widths[i];
  });
  if (marker.length) panels.push({ from: s, to: top, side: "main" });
  panels.push({ from: top, to: low, side: "accent" }, { from: low, to: HALF, side: "main" });
  return panels;
}

export function createWheel(order: OrderState, count: 3 | 4, audi: boolean) {
  const root = new Group();
  root.name = `Wheel_${count}_Spoke`;
  const leathers = new Map<string, MeshStandardMaterial>();
  function leather(id: string, stripe = false) {
    const swatch = resolveListedColor(LEATHER_MATERIALS, id);
    const url = (stripe && swatch.stripe) || swatch.texture;
    const key = `${url || swatch.id}:${stripe ? "s" : "l"}`;
    const cached = leathers.get(key);
    if (cached) return cached;
    // Finer tiling than boots — clrchart swatches read oversized on the ~350mm rim otherwise.
    const map = url ? swatchTexture(url, 2.6) : null;
    const suede = /ALC|NAPPA/i.test(id);
    const material = new MeshStandardMaterial({
      name: id,
      map,
      color: map ? "#ffffff" : swatch.hex,
      bumpMap: map,
      bumpScale: suede ? 0.08 : 0.28,
      roughness: suede ? 0.92 : 0.58,
      envMapIntensity: suede ? 0.12 : 0.32,
    });
    leathers.set(key, material);
    return material;
  }
  const primary = leather(order.leather);
  const accent = !order.secondary || ["None", "-"].includes(order.secondary) ? primary : leather(order.secondary);
  root.add(wheelBody(count, primary, accent, audi));
  const spokes = wheelSpokes(count);
  const padded = order.wheelpadding === "PADDING" || order.wheelpadding === "P+T";
  const grips = order.wheelpadding === "THUMBGRIPS" || order.wheelpadding === "P+T";
  const layer = order.wheeltype.includes("HEATED") ? 1.1 : order.wheeltype === "WHEEL-IS-PLASTIC" ? -0.7 : 0;
  const radius = 17.2 + (padded ? 2.8 : 0) + layer;
  const halfGrip = Math.PI * radius;
  const custom = order.finishing === "CUSTOM" ? order.custom : "";
  const piping = order.finishing === "PIPING";
  const parallel = order.pleats === "PARALLEL";
  const pleated = parallel || order.pleats === "DIAMOND";
  const stitches = new StitchBatch(1);
  const thread = (panel: Panel, choice = order.thread) =>
    resolveListedColor(THREAD_MATERIALS, threadPaintId(order, panel.side, choice)).hex;
  const bump = (x: number) => Math.exp(-x * x);
  const distanceFromSpoke = (s: number) => {
    let distance = Infinity;
    for (const spoke of spokes) {
      const gap = Math.abs(((s / R - spoke.angle + Math.PI) % (Math.PI * 2)) - Math.PI) * R;
      distance = Math.min(distance, gap - spoke.width * 0.5);
    }
    return distance;
  };

  for (const panel of coverPanels(order, count === 4)) {
    const { from, to, marker } = panel;
    const material = marker ? leather(marker, true) : panel.side === "main" ? primary : accent;
    const color = thread(panel);
    const span = to - from;
    const sample = (s: number, v: number) => {
      const a = s / R;
      // v = 0 is the rear hand-laced seam; ±halfGrip meet at the outer crown.
      const b = Math.PI + v / radius;
      const inner = Math.max(0, -Math.cos(b));
      const shoulder = bump((Math.abs(a) - 1.32) / 0.4);
      const thumb = bump((Math.abs(a) - 1.12) / 0.12);
      const joint = Math.min(from === -HALF ? Infinity : s - from, to === HALF ? Infinity : to - s);
      const join = 0.65 * bump(joint / 1.2) + 0.55 * bump(v / 1.4);
      const bridge = 7.5 * bump(Math.max(0, distanceFromSpoke(s)) / 14);
      const grip = inner ** 2 * (bridge + shoulder * 2.8 + thumb * (grips ? 15 : 2.2));
      let pad = 0;
      if (pleated && !marker) {
        const puff = (u: number) => Math.abs(Math.sin((u * Math.PI) / pitch));
        pad =
          1.5 *
          (parallel ? puff(s) ** 2 : puff(s + v) * puff(s - v)) *
          MathUtils.smoothstep(Math.min(Math.abs(v), halfGrip - Math.abs(v), joint), 0, 6);
      }
      const r = radius + pad - join;
      const radial = R + Math.cos(b) * (r + grip);
      const z = Math.sin(b) * (r * 1.08 + shoulder * 1.4 + grip * 0.2);
      const point = new Vector3(Math.sin(a) * radial, Math.cos(a) * radial, z);
      const normal = new Vector3(Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b));
      return { point, normal };
    };
    const quality = getQuality();
    const steps = Math.ceil(span / (pleated ? Math.max(1.1, quality.wheelStep * 0.65) : quality.wheelStep));
    const cover = loft(
      steps,
      quality.wheelSides,
      (i, angle) => sample(from + (i / steps) * span, (angle - Math.PI) * radius).point,
      marker ? span * 2.8 : span,
      halfGrip * 2,
    );
    const rim = new Mesh(cover, material);
    rim.name = marker ? `Center_Marker_${marker}` : `Leather_${panel.side}`;
    root.add(rim);

    // Lacings stop at spoke roots — Redline wraps those junctions separately.
    const rows: readonly [number, string][] =
      bootSeams[custom] ??
      (order.finishing === "QUADRUPLE"
        ? [
            [-5.5, thread(panel, order.quad)],
            [-2.4, color],
            [2.4, color],
            [5.5, thread(panel, order.quad)],
          ]
        : [
            [-2.6, color],
            [2.6, color],
          ]);
    const n = Math.max(1, Math.round(span / 5));
    const step = span / n;
    for (let i = 0; i < n; i++) {
      const s = from + i * step;
      if (distanceFromSpoke(s + step / 2) < 9 || piping) continue;
      if (custom === "BASEBALL") {
        for (const sign of [-1, 1] as const) {
          stitches.stitch((t) => sample(s + step * (0.18 + t * 0.58), sign * t * 5.2), color, 0.62);
        }
      } else {
        for (const [v, hex] of rows) {
          stitches.stitch((t) => sample(s + step * (0.06 + t * 0.88), v), hex, 0.56);
        }
        // Inner lace X-stitch — matches the Miata / TRD / C7 product photos.
        if (!bootSeams[custom] || zigzagThread[custom]) {
          stitches.stitch(
            (t) => sample(s + t * step, (i % 2 ? -1 : 1) * (5.6 * t - 2.8)),
            zigzagThread[custom] ?? color,
            0.52,
            0.2,
          );
        }
      }
    }
    if (piping) {
      const path = Array.from({ length: steps + 1 }, (_, i) => sample(from + (span * i) / steps, 0).point);
      root.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(path), steps, 1.9, 10, false), leather(order.piping)));
    }
    if (!marker && (pleated || custom === "DIAMOND STITCHING")) {
      for (const slope of parallel ? [0] : [-1, 1]) {
        for (let x = Math.floor((from - halfGrip) / pitch) * pitch; x < to + halfGrip; x += pitch) {
          for (let v = -halfGrip + 2; v < halfGrip - 5; v += 3.6) {
            const s = x + slope * v;
            if (s < from + 4 || s > to - 4 || Math.abs(v) < 7 || Math.abs(v + 3.6) < 7) continue;
            stitches.stitch((t) => sample(s + slope * t * 3.1, v + t * 3.1), color, 0.44);
          }
        }
      }
    }
  }
  if (!piping || pleated) root.add(stitches.mesh("Wheel_Stitching"));
  return root;
}
