import { DoubleSide, MeshStandardMaterial, type Material, type Mesh, type Object3D } from "three";

const RING_NAME = "BootRing";

/** Socket-local Y (meters). Between “leather through” and “floating gap”. */
const SEAT_Y = 0.0004;

function chromeMaterials(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    // Ring GLB uses a negative scale; DoubleSide keeps chrome lit correctly.
    const next = new MeshStandardMaterial({
      color: "#c8c8c8",
      metalness: 1,
      roughness: 0.22,
      envMapIntensity: 1.15,
      side: DoubleSide,
    });
    const prior = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of prior) (material as Material).dispose?.();
    mesh.material = next;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = "CollarRing";
  });
}

function disposeTree(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) (material as Material).dispose?.();
  });
}

/** Place the chrome collar ring on the boot opening; follows KnobSocket on gear shifts. */
export function mountBootRing(bootRoot: Object3D, ringSource: Object3D) {
  const style = [...bootRoot.children].find((child) => child.name.startsWith("style:")) ?? bootRoot;
  const socket = style.getObjectByName("KnobSocket") ?? bootRoot.getObjectByName("KnobSocket");
  if (!socket) return;

  const prior = bootRoot.getObjectByName(RING_NAME) ?? style.getObjectByName(RING_NAME);
  if (prior) {
    prior.parent?.remove(prior);
    disposeTree(prior);
  }

  const ring = ringSource.clone(true);
  ring.name = RING_NAME;
  chromeMaterials(ring);

  // Authored in boot world space — add, attach (keeps world pose), then seat slightly.
  style.add(ring);
  ring.updateMatrixWorld(true);
  socket.attach(ring);
  ring.position.y += SEAT_Y;
}
