import { Group, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { bootSeams, bootStripes, zigzagThread } from "../config/bootFinishes";
import { LEATHER_MATERIALS, THREAD_MATERIALS, resolveListedColor } from "../config/materials";
import { threadPaintId } from "../config/orderScene";
import type { OrderState } from "../features/order/store";
import { BootPanel, CENTER, isBootPanel } from "./bootSurface";
import { BootStitches, lace, padding, quilt } from "./bootStitches";
import { applyAxisBootPatterns } from "./specialPatterns";
import { swatchTexture } from "./swatchTextures";

function addBands(panel: BootPanel, bands: readonly string[], columns: number, extras: Group, stitches: BootStitches) {
  bands.forEach((id, i) => {
    const left = CENTER + (i - bands.length / 2) * columns;
    const right = left + columns;
    const leather = resolveListedColor(LEATHER_MATERIALS, id);
    const texture = leather.stripe || leather.texture;
    const material = new MeshStandardMaterial({
      color: texture ? "#ffffff" : leather.hex,
      map: texture ? swatchTexture(texture) : null,
      roughness: 0.8,
      envMapIntensity: 0.22,
    });
    const insert = new Mesh(panel.band(left, right), material);
    insert.name = `Boot_Band_${i}`;
    extras.add(insert);
    for (const edge of [left, right]) {
      stitches.row(panel, (y) => {
        const x = panel.column(edge, y);
        return x + (panel.column(edge === left ? right : left, y) - x) * 0.16;
      }, leather.hex, 0.32, 0.18);
    }
  });
}

// Called by the plain shift-boot preview only. The returned layout-effect
// cleanup also runs on product changes, before repainting and on unmount.
export function applyBootPatterns(root: Object3D, order: OrderState) {
  const custom = order.finishing === "CUSTOM" ? order.custom : "";
  const quadruple = order.finishing === "QUADRUPLE";
  const bands = bootStripes[custom];
  const columns = bands?.length === 2 ? 5 : 4;
  const rows = bootSeams[custom];
  const parallel = order.pleats === "PARALLEL";
  const pleated = parallel || order.pleats === "DIAMOND";
  const grid = pleated || custom === "DIAMOND STITCHING";
  const baseball = custom === "BASEBALL";
  if (!bands && !rows && !quadruple && !grid && !baseball) return;

  const shell = root.getObjectByName("style:contrast") ?? root.getObjectByName("style:half");
  if (!shell?.visible) return;
  const main = shell.getObjectByName("Leather_Main");
  const accent = shell.getObjectByName("Leather_Accent");
  // True 2-panel GLBs are not sew-grid UVs — use ribbon-offset patterns instead.
  if (!(main instanceof Mesh) || !(accent instanceof Mesh) || !isBootPanel(main) || !isBootPanel(accent)) {
    applyAxisBootPatterns(root, order);
    return;
  }

  const extras = new Group();
  const stitches = new BootStitches();
  const restore: (() => void)[] = [];
  const thread = (panel: BootPanel, choice = order.thread) =>
    resolveListedColor(THREAD_MATERIALS, threadPaintId(order, panel.side, choice)).hex;

  const panelsFor = (mesh: Mesh) => {
    if (pleated) {
      const original = mesh.geometry;
      const padded = original.clone();
      mesh.geometry = padded;
      restore.push(() => {
        mesh.geometry = original;
        padded.dispose();
      });
    }
    const panels = [new BootPanel(mesh, 0), new BootPanel(mesh, 1)];
    if (pleated) {
      for (const panel of panels) panel.pad(padding(parallel));
      mesh.geometry.computeVertexNormals();
    }
    return panels;
  };
  const [back, front] = panelsFor(main);
  const [right, left] = panelsFor(accent);
  const panels = [front, right, back, left];
  if (quadruple || rows || baseball) {
    for (const name of ["Thread_On_Main", "Thread_On_Accent"]) {
      const mesh = shell.getObjectByName(name);
      if (!mesh) continue;
      const visible = mesh.visible;
      mesh.visible = false;
      restore.push(() => { mesh.visible = visible; });
    }
  }

  for (const [i, panel] of panels.entries()) {
    const next = panels[(i + 1) % panels.length];
    const color = thread(panel);
    const striped = bands && panel.side === "main";
    if (grid) quilt(panel, stitches, color, parallel, striped ? columns * bands.length / 2 : 0);
    if (striped) addBands(panel, bands, columns, extras, stitches);
    if (quadruple) {
      for (const side of [-1, 1]) {
        stitches.row(panel, (y) => side * (panel.width(y) - 2), color);
        stitches.row(panel, (y) => side * (panel.width(y) - 5), thread(panel, order.quad));
      }
    }
    if (rows) {
      for (const [offset, hex] of rows) {
        const surface = offset <= 0 ? panel : next;
        stitches.row(surface, (y) => (offset <= 0 ? 1 : -1) * surface.width(y) + offset, hex);
      }
      if (zigzagThread[custom]) lace([panel, next], stitches, [zigzagThread[custom]]);
    }
    if (baseball) lace([panel, next], stitches, [color, thread(next)]);
  }

  extras.add(stitches.mesh());
  main.add(extras);
  return () => {
    extras.removeFromParent();
    for (const mesh of extras.children) {
      if (!(mesh instanceof Mesh)) continue;
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    for (const undo of restore) undo();
  };
}
