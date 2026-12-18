import { BufferGeometry, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { bootSeams, bootStripes, zigzagThread } from "../config/bootFinishes";
import { LEATHER_MATERIALS, THREAD_MATERIALS, resolveListedColor } from "../config/materials";
import { styleFor, threadPaintId } from "../config/orderScene";
import type { OrderState } from "../features/order/store";
import { swatchTexture } from "./swatchTextures";

const M_LIGHT = "#6ec8ea";
const M_DARK = "#163e8a";
const M_RED = "#e10600";

const STRIPE_SETS: Record<string, [string, string, string]> = {
  "M STRIPES": [M_LIGHT, M_DARK, M_RED],
  GERMANFLAG: ["#161616", "#d00000", "#f0c400"],
  ITALIANFLAG: ["#009246", "#f4f5f0", "#ce2b37"],
  "R-W-B-STRIPES": ["#c8102e", "#f7f7f5", "#1d4e89"],
  "NISMO STRIPES": ["#161616", "#e10600", "#d5d8de"],
  "TRD STRIPES 1": ["#e10600", "#f7f7f5", "#e10600"],
  "TRD STRIPES 2": ["#161616", "#e10600", "#f7f7f5"],
  ALPINA: ["#0a3d91", "#1f8a4c", "#0a3d91"],
};

function colorOf(id: string) {
  if (id.startsWith("#")) return id;
  return THREAD_MATERIALS.find((item) => item.id === id)?.hex ?? LEATHER_MATERIALS.find((item) => item.id === id)?.hex ?? "#111111";
}

function clearExtras(root: Object3D) {
  const extras: Object3D[] = [];
  root.traverse((object) => {
    if (object.name.startsWith("stitch-extra")) extras.push(object);
  });
  for (const extra of extras) {
    const mesh = extra as Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material) => material.dispose());
    }
    extra.parent?.remove(extra);
  }
}

function offsetRibbon(geometry: BufferGeometry, distance: number) {
  geometry.computeVertexNormals();
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let index = 0; index < position.count; index += 1) {
    const nx = normal.getX(index);
    const ny = normal.getY(index);
    const nz = normal.getZ(index);
    let sx = ny;
    let sy = -nx;
    let sz = 0;
    let length = Math.hypot(sx, sy, sz);
    if (length < 0.2) {
      sx = nz;
      sy = 0;
      sz = -nx;
      length = Math.hypot(sx, sy, sz) || 1;
    }
    position.setXYZ(
      index,
      position.getX(index) + (sx / length) * distance + nx * 0.00035,
      position.getY(index) + (sy / length) * distance + ny * 0.00035,
      position.getZ(index) + (sz / length) * distance + nz * 0.00035,
    );
  }
  position.needsUpdate = true;
}

function paintSolid(mesh: Mesh, hex: string) {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const material of materials) {
    const standard = material as MeshStandardMaterial;
    if (!standard.color) continue;
    standard.color.set(hex);
    standard.map = null;
    standard.emissive?.set("#000000");
    standard.roughness = 0.45;
    standard.metalness = 0;
    standard.needsUpdate = true;
  }
}

function threadMeshes(group: Object3D) {
  const meshes: Mesh[] = [];
  group.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || mesh.name.startsWith("stitch-extra")) return;
    if (mesh.name === "Thread_Main" || mesh.name === "Thread_On_Main" || mesh.name === "Thread_On_Accent") meshes.push(mesh);
  });
  return meshes;
}

function addRows(group: Object3D, rows: { offset: number; color: string }[]) {
  for (const mesh of threadMeshes(group)) {
    rows.forEach((row, index) => {
      const clone = mesh.clone();
      clone.name = `stitch-extra-${mesh.name}-${index}`;
      clone.geometry = mesh.geometry.clone();
      offsetRibbon(clone.geometry, row.offset);
      clone.material = Array.isArray(mesh.material) ? mesh.material.map((material) => material.clone()) : mesh.material.clone();
      paintSolid(clone, row.color);
      mesh.parent?.add(clone);
    });
  }
}

function recolorThreads(group: Object3D, hex: string) {
  for (const mesh of threadMeshes(group)) paintSolid(mesh, hex);
}

function stripeMeshes(group: Object3D) {
  const meshes: Mesh[] = [];
  group.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && (mesh.name === "Stripe" || mesh.name === "Stripe_Left" || mesh.name === "Stripe_Right" || mesh.name === "Piping")) {
      meshes.push(mesh);
    }
  });
  return meshes;
}

function paintStripes(group: Object3D, colors: [string, string, string]) {
  const left = stripeMeshes(group).filter((mesh) => mesh.name === "Stripe_Left" || mesh.name === "Stripe");
  const right = stripeMeshes(group).filter((mesh) => mesh.name === "Stripe_Right");
  for (const mesh of left) paintSolid(mesh, colors[0]);
  for (const mesh of right) paintSolid(mesh, colors[2]);
  const source = left[0];
  if (!source) return;
  const middle = source.clone();
  middle.name = "stitch-extra-stripe-middle";
  middle.geometry = source.geometry.clone();
  offsetRibbon(middle.geometry, 0.008);
  middle.material = Array.isArray(source.material) ? source.material.map((material) => material.clone()) : source.material.clone();
  paintSolid(middle, colors[1]);
  source.parent?.add(middle);
}


// Handbrake GLBs have a different panel layout from the shift boot.
export function applyHandbrakePatterns(root: Object3D, order: OrderState) {
  clearExtras(root);
  const group = root.getObjectByName(`style:${styleFor(order, "brake")}`);
  if (!group) return;
  const inner = colorOf(order.thread === "Matching" || order.thread === "Contrasting" ? order.leather : order.thread);
  const outside = order.quad === "Matching" ? colorOf(order.leather) : order.quad === "Contrasting" ? colorOf(order.secondary === "None" ? order.leather : order.secondary) : order.quad === "Other" ? "#111111" : colorOf(order.quad);

  if (order.finishing === "QUADRUPLE") {
    addRows(group, [{ offset: 0.0024, color: outside }]);
    return;
  }

  if (order.finishing !== "CUSTOM") return;
  const choice = order.custom;
  const stripes = STRIPE_SETS[choice];
  if (stripes) {
    paintStripes(group, stripes);
    return;
  }

  if (choice === "DIAMOND STITCHING") {
    addRows(group, [
      { offset: 0.003, color: inner },
      { offset: 0.006, color: inner },
      { offset: -0.003, color: inner },
    ]);
    return;
  }

  if (choice === "BASEBALL") {
    addRows(group, [
      { offset: 0.0011, color: inner },
      { offset: -0.0011, color: inner },
    ]);
    return;
  }

  if (choice === "M-STITCH 1") addRows(group, [{ offset: 0.0024, color: inner }]);
  if (choice === "M-STITCH 2") {
    addRows(group, [
      { offset: 0.0022, color: inner },
      { offset: 0.0044, color: inner },
    ]);
  }
  if (choice === "M-STITCH 3") {
    recolorThreads(group, M_LIGHT);
    addRows(group, [
      { offset: 0.0024, color: M_DARK },
      { offset: 0.0048, color: M_RED },
    ]);
  }
  if (choice === "M-STITCH 4") {
    addRows(group, [
      { offset: 0.0022, color: M_DARK },
      { offset: 0.0044, color: inner },
      { offset: 0.0066, color: M_RED },
    ]);
  }
  if (choice === "M-STITCH 5") {
    recolorThreads(group, M_LIGHT);
    addRows(group, [
      { offset: 0.002, color: M_DARK },
      { offset: 0.004, color: M_RED },
      { offset: 0.006, color: M_LIGHT },
      { offset: 0.008, color: M_DARK },
    ]);
  }
}

function paintStripeLeather(mesh: Mesh, leatherId: string) {
  const leather = resolveListedColor(LEATHER_MATERIALS, leatherId);
  const url = leather.stripe || leather.texture;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const material of materials) {
    const standard = material as MeshStandardMaterial;
    if (!standard.color) continue;
    standard.map = url ? swatchTexture(url, 1.75) : null;
    standard.color.set(url ? "#ffffff" : leather.hex);
    standard.roughness = 0.8;
    standard.envMapIntensity = 0.22;
    standard.metalness = 0;
    standard.needsUpdate = true;
  }
}

function paintBootStripes(group: Object3D, bands: readonly string[]) {
  const left = stripeMeshes(group).filter((mesh) => mesh.name === "Stripe_Left" || mesh.name === "Stripe");
  const right = stripeMeshes(group).filter((mesh) => mesh.name === "Stripe_Right");
  if (bands.length === 1) {
    for (const mesh of [...left, ...right]) paintStripeLeather(mesh, bands[0]);
    return;
  }
  if (bands.length === 2) {
    for (const mesh of left) paintStripeLeather(mesh, bands[0]);
    for (const mesh of right) paintStripeLeather(mesh, bands[1]);
    if (!right.length && left[0]) {
      const mid = left[0].clone();
      mid.name = "stitch-extra-stripe-second";
      mid.geometry = left[0].geometry.clone();
      offsetRibbon(mid.geometry, 0.01);
      mid.material = Array.isArray(left[0].material)
        ? left[0].material.map((material) => material.clone())
        : left[0].material.clone();
      paintStripeLeather(mid, bands[1]);
      left[0].parent?.add(mid);
    }
    return;
  }
  // 3-band packs — same layout as 4-panel / handbrake paintStripes.
  for (const mesh of left) paintStripeLeather(mesh, bands[0]);
  for (const mesh of right) paintStripeLeather(mesh, bands[2]);
  const source = left[0];
  if (!source) return;
  const middle = source.clone();
  middle.name = "stitch-extra-stripe-middle";
  middle.geometry = source.geometry.clone();
  offsetRibbon(middle.geometry, 0.008);
  middle.material = Array.isArray(source.material)
    ? source.material.map((material) => material.clone())
    : source.material.clone();
  paintStripeLeather(middle, bands[1]);
  source.parent?.add(middle);
}

/**
 * 2-panel (AXIS) shift boots lack sew-grid UVs, but specials must follow the same
 * bootFinishes tables as 4-panel (bootSeams mm offsets, bootStripes leather IDs, quadruple).
 */
export function applyAxisBootPatterns(root: Object3D, order: OrderState) {
  clearExtras(root);
  const style = styleFor(order, "shift");
  const group = root.getObjectByName(`style:${style}`);
  if (!group?.visible) return;

  // Same rule as 4-panel piping GLB: no decorative seam stitching.
  if (order.finishing === "PIPING") {
    for (const mesh of threadMeshes(group)) mesh.visible = false;
    return;
  }

  const inner = colorOf(threadPaintId(order, "main"));
  const quadOutside = colorOf(threadPaintId(order, "main", order.quad));

  if (order.finishing === "QUADRUPLE") {
    // Match applyBootPatterns: inner row ~2mm from seam, outer ~5mm in quad colour, both sides.
    for (const mesh of threadMeshes(group)) mesh.visible = false;
    addRows(group, [
      { offset: 0.002, color: inner },
      { offset: 0.005, color: quadOutside },
      { offset: -0.002, color: inner },
      { offset: -0.005, color: quadOutside },
    ]);
    return;
  }

  if (order.finishing !== "CUSTOM") return;
  const choice = order.custom;

  const stripeBands = bootStripes[choice];
  if (stripeBands) {
    paintBootStripes(group, stripeBands);
    return;
  }

  if (choice === "DIAMOND STITCHING") {
    // Approximate the 4-panel diamond grid with parallel seam rows.
    addRows(group, [
      { offset: 0.003, color: inner },
      { offset: 0.006, color: inner },
      { offset: -0.003, color: inner },
      { offset: -0.006, color: inner },
    ]);
    return;
  }

  if (choice === "BASEBALL") {
    addRows(group, [
      { offset: 0.0015, color: inner },
      { offset: -0.0015, color: colorOf(threadPaintId(order, "accent")) },
    ]);
    return;
  }

  const seams = bootSeams[choice];
  if (seams) {
    // Exact bootSeams table: mm → meters (same signed distances as 4-panel).
    if (zigzagThread[choice]) recolorThreads(group, zigzagThread[choice]);
    addRows(
      group,
      seams.map(([mm, hex]) => ({ offset: mm / 1000, color: hex })),
    );
  }
}
