import { Quaternion, Vector3, type Material, type Mesh, type Object3D } from "three";

const IDENTITY = new Quaternion();

function cloneMaterials(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map((material) => material.clone())
      : (mesh.material as Material).clone();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

function disposeMaterials(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) material.dispose();
  });
}

export function swapKnob(bootScene: Object3D, knobScene: Object3D) {
  const socket = bootScene.getObjectByName("KnobSocket");
  const source = knobScene.getObjectByName("GearKnob");
  if (!socket || !source) throw new Error("Missing KnobSocket or GearKnob");

  const next = source.clone(true);
  next.position.set(0, 0, 0);
  next.quaternion.copy(IDENTITY);
  next.scale.setScalar(1);
  cloneMaterials(next);
  for (const child of [...socket.children]) {
    if (child.name !== "GearKnob") continue;
    disposeMaterials(child);
    socket.remove(child);
  }
  socket.add(next);
  return next;
}

export const SOCKET_REST = new Vector3(-0.0105, 0.112, -0.0108);
