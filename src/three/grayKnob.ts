import type { Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D } from "three";

function insideKnob(object: Object3D) {
  let node: Object3D | null = object;
  while (node) {
    if (node.name === "GearKnob") return true;
    node = node.parent;
  }
  return false;
}

export function grayOutKnob(root: Object3D) {
  root.traverse((object) => {
    if (!insideKnob(object)) return;
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const standard = material as MeshStandardMaterial;
      if (!standard.color) continue;
      const detail = /mark|stripe|groove|pattern|line/i.test(`${mesh.name} ${material.name}`);
      standard.color.set(detail ? "#5e656c" : "#c4c7cb");
      standard.map = null;
      standard.metalness = detail ? 0.12 : 0.58;
      standard.roughness = detail ? 0.5 : 0.34;
      standard.envMapIntensity = 0.65;
      standard.emissive?.set("#000000");
      const physical = standard as MeshPhysicalMaterial;
      if (physical.sheen !== undefined) physical.sheen = 0;
      if (physical.clearcoat !== undefined) {
        physical.clearcoat = detail ? 0 : 0.16;
        physical.clearcoatRoughness = 0.4;
      }
      standard.needsUpdate = true;
    }
  });
}
