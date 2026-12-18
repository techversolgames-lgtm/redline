import type { Material, Mesh, Object3D } from "three";

const OVERLAY_MESHES = new Set(["Stripe", "Stripe_Left", "Stripe_Right", "Piping"]);

function cloneMaterials(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map((material) => (material as Material).clone())
      : (mesh.material as Material).clone();
  });
}

/** Copy stripe/piping meshes from a finish GLB onto the active two-tone boot shell. */
export function mountFinishOverlay(styleGroup: Object3D, finishSource: Object3D) {
  const boot = styleGroup.children[0] ?? styleGroup;
  for (const name of OVERLAY_MESHES) {
    const prior = boot.getObjectByName(name);
    if (prior?.parent) prior.parent.remove(prior);
  }

  finishSource.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !OVERLAY_MESHES.has(mesh.name)) return;
    const next = mesh.clone(true);
    cloneMaterials(next);
    boot.add(next);
  });
}
