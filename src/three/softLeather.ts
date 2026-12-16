import {
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  Vector2,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
} from "three";
import { SOCKET_REST } from "./swapKnob";

export const PIVOT_Y = 0;
export const COLLAR_Y = 0.118;

const TRAVEL = 0.03;

export const GEARS = [
  { id: "N", label: "N", x: 0, z: 0 },
  { id: "1", label: "1", x: -1, z: -1 },
  { id: "2", label: "2", x: -1, z: 1 },
  { id: "3", label: "3", x: 0, z: -1 },
  { id: "4", label: "4", x: 0, z: 1 },
  { id: "5", label: "5", x: 1, z: -1 },
  { id: "6", label: "6", x: 1, z: 1 },
  { id: "R", label: "R", x: -1.45, z: 0 },
] as const;

export function gearOffset(id: string) {
  const gear = GEARS.find((item) => item.id === id) ?? GEARS[0];
  return { x: gear.x * TRAVEL, z: gear.z * TRAVEL };
}
const LEATHER = new Set([
  "Leather_Main",
  "Leather_Accent",
  "Stripe",
  "Stripe_Left",
  "Stripe_Right",
  "Piping",
]);

const DEFORM = new Set([
  ...LEATHER,
  "Thread_Main",
  "Thread_On_Main",
  "Thread_On_Accent",
  "Lining",
]);

const SOCKET_XZ = new Vector2(SOCKET_REST.x, SOCKET_REST.z);

const LEATHER_GLSL = /* glsl */ `
uniform vec2 uShift;
uniform vec2 uSoft;
uniform vec2 uSocket;
uniform float uPivotY;
uniform float uCollarY;

float leatherWeight(float y) {
  return clamp((y - uPivotY) / max(uCollarY - uPivotY, 0.001), 0.0, 1.0);
}

vec3 rotateLean(vec3 p, float amount) {
  float h = max(uCollarY - uPivotY, 0.001);
  vec3 axis = vec3(uShift.y, 0.0, -uShift.x);
  float axisLen = length(axis);
  if (axisLen < 1e-5) return p;
  axis /= axisLen;
  float angle = atan(axisLen, h) * amount;
  float s = sin(angle);
  float c = cos(angle);
  return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}

vec3 softLeatherPoint(vec3 p) {
  float t = leatherWeight(p.y);
  // The opening rides with the knob. The hem stays on the base.
  vec2 stick = uShift * t;
  vec2 fromSocket = p.xz - uSocket;
  float radLen = length(fromSocket);
  vec2 radN = radLen > 1e-4 ? fromSocket / radLen : vec2(0.0);
  float lean = length(uShift);
  vec2 leanDir = lean > 1e-5 ? uShift / lean : vec2(1.0, 0.0);
  float facing = dot(radN, leanDir);

  // A shallow gather in the belly. The cuff and the hem keep their made shape,
  // so the seam and the stitches cannot pull apart.
  // At rest the surface must match the GLB sampled by the preview stitches.
  float belly = smoothstep(0.0, 0.03, lean) * smoothstep(0.2, 0.4, t) * (1.0 - smoothstep(0.58, 0.78, t));
  float pinch = belly * smoothstep(-0.2, 0.85, facing);
  float give = belly * (1.0 - smoothstep(-0.65, 0.2, facing));
  float radiusScale = 1.0 - pinch * 0.08 + give * 0.03;
  vec2 shaped = fromSocket * radiusScale;
  float crease = sin(t * 7.0 - facing) * pinch * min(lean, 0.035) * 0.12;

  vec3 outP;
  outP.xz = shaped + uSocket + stick;
  outP.y = p.y + crease;
  return outP;
}
`;

const NORMAL_CHUNK = /* glsl */ `
float leatherW = leatherWeight(position.y);
vec3 objectNormal = rotateLean(normal, leatherW);
#ifdef USE_TANGENT
  vec3 objectTangent = rotateLean(vec3(tangent.xyz), leatherW);
#endif
`;

function injectLeather(source: string) {
  return source
    .replace("#include <common>", `#include <common>\n${LEATHER_GLSL}`)
    .replace("#include <beginnormal_vertex>", NORMAL_CHUNK)
    .replace("#include <begin_vertex>", "vec3 transformed = softLeatherPoint(position);");
}

function patchMaterial(material: Material, shift: Vector2, soft: Vector2) {
  const shaderMaterial = material as MeshStandardMaterial;
  shaderMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uShift = { value: shift };
    shader.uniforms.uSoft = { value: soft };
    shader.uniforms.uSocket = { value: SOCKET_XZ };
    shader.uniforms.uPivotY = { value: PIVOT_Y };
    shader.uniforms.uCollarY = { value: COLLAR_Y };
    shader.vertexShader = injectLeather(shader.vertexShader);
  };
  shaderMaterial.customProgramCacheKey = () => "soft-leather-lean-v8";
}

function tuneLeather(physical: MeshPhysicalMaterial) {
  // Skip when a swatch map is already applied — applyConfiguration owns textured look.
  if (physical.map) return;
  physical.metalness = 0;
  physical.metalnessMap = null;
  physical.roughness = 0.42;
  physical.sheen = 0.12;
  physical.sheenRoughness = 0.65;
  physical.sheenColor.set("#ffffff");
  physical.clearcoat = 0.04;
  physical.clearcoatRoughness = 0.55;
  physical.envMapIntensity = 0.28;
  physical.needsUpdate = true;
}

function softenLeather(material: Material) {
  const source = material as MeshStandardMaterial;
  if ((source as MeshPhysicalMaterial).isMeshPhysicalMaterial) {
    const physical = source as MeshPhysicalMaterial;
    tuneLeather(physical);
    return physical;
  }
  const physical = new MeshPhysicalMaterial({
    map: source.map,
    normalMap: source.normalMap,
    roughnessMap: source.roughnessMap,
    aoMap: source.aoMap,
    color: source.color.clone(),
    normalScale: source.normalScale?.clone(),
    roughness: source.roughness,
    metalness: 0,
  });
  tuneLeather(physical);
  return physical;
}

export type BootRig = {
  scene: Object3D;
  drive: (x: number, z: number, dt: number) => void;
};

export function mountSoftBoot(scene: Object3D): BootRig {
  const shift = new Vector2();
  const soft = new Vector2();
  const target = new Vector2();
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uShift = { value: shift };
    shader.uniforms.uSoft = { value: soft };
    shader.uniforms.uSocket = { value: SOCKET_XZ };
    shader.uniforms.uPivotY = { value: PIVOT_Y };
    shader.uniforms.uCollarY = { value: COLLAR_Y };
    shader.vertexShader = injectLeather(shader.vertexShader);
  };
  depth.customProgramCacheKey = () => "soft-leather-lean-depth-v8";

  scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !DEFORM.has(mesh.name)) return;
    const source = mesh.material as Material;
    const next = LEATHER.has(mesh.name) ? softenLeather(source) : source;
    if (next !== source) mesh.material = next;
    patchMaterial(next, shift, soft);
    mesh.customDepthMaterial = depth;
    if ((next as MeshStandardMaterial).isMeshStandardMaterial && !LEATHER.has(mesh.name)) {
      (next as MeshStandardMaterial).roughness = 0.38;
      (next as MeshStandardMaterial).envMapIntensity = 0.12;
    }
  });

  return {
    scene,
    drive(x, z, dt) {
      target.set(x, z);
      const follow = 1 - Math.exp(-Math.min(dt, 0.05) * 4.2);
      soft.lerp(target, follow);
      shift.copy(target);
      scene.traverse((object) => {
        if (object.name !== "KnobSocket") return;
        if (!object.userData.rest) object.userData.rest = object.position.clone();
        const rest = object.userData.rest as Vector3;
        const along = Math.min(rest.y / COLLAR_Y, 1);
        object.position.set(rest.x + x * along, rest.y, rest.z + z * along);
      });
    },
  };
}
