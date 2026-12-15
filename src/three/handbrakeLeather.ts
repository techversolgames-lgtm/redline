import {
  Group,
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
} from "three";

const PIVOT = new Vector3(0, 0.003, -0.082);
export const HANDBRAKE_LIFT = -0.28;

const RIGID = new Set(["Grip", "Metal", "Button", "Lining", "Piping"]);
const SOFT = new Set([
  "Leather_Main",
  "Leather_Accent",
  "Stripe",
  "Stripe_Left",
  "Stripe_Right",
  "Thread_Main",
  "Thread_On_Main",
  "Thread_On_Accent",
]);

const LEATHER_GLSL = /* glsl */ `
uniform float uLift;
uniform vec3 uPivot;
uniform float uAngle;

vec3 rotateUp(vec3 p, float angle) {
  vec3 q = p - uPivot;
  float s = sin(angle);
  float c = cos(angle);
  return vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c) + uPivot;
}

float leatherWeight(vec3 p) {
  return smoothstep(0.004, 0.018, p.y);
}

vec3 handbrakePoint(vec3 p) {
  float angle = uLift * uAngle;
  return mix(p, rotateUp(p, angle), leatherWeight(p));
}
`;

const NORMAL_CHUNK = /* glsl */ `
float stretchAngle = uLift * uAngle * leatherWeight(position);
float stretchS = sin(stretchAngle);
float stretchC = cos(stretchAngle);
vec3 objectNormal = vec3(normal.x, normal.y * stretchC - normal.z * stretchS, normal.y * stretchS + normal.z * stretchC);
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(tangent.x, tangent.y * stretchC - tangent.z * stretchS, tangent.y * stretchS + tangent.z * stretchC);
#endif
`;

const UV_FIX = /* glsl */ `
#include <uv_vertex>
float leatherTile = mix(1.0, 1.0 + 2.8 * uLift, leatherWeight(position));
#ifdef USE_MAP
  vMapUv *= leatherTile;
#endif
#ifdef USE_NORMALMAP
  vNormalMapUv *= leatherTile;
#endif
#ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv *= leatherTile;
#endif
#ifdef USE_METALNESSMAP
  vMetalnessMapUv *= leatherTile;
#endif
`;

function inject(source: string, tile = true) {
  const patched = source
    .replace("#include <common>", `#include <common>\n${LEATHER_GLSL}`)
    .replace("#include <beginnormal_vertex>", NORMAL_CHUNK)
    .replace("#include <begin_vertex>", "vec3 transformed = handbrakePoint(position);");
  return tile ? patched.replace("#include <uv_vertex>", UV_FIX) : patched;
}

export type HandbrakeRig = {
  scene: Object3D;
  drive: (lift: number) => void;
};

function findPart(root: Object3D, name: string) {
  let found: Object3D | undefined;
  root.traverse((object) => {
    if (object === root) return;
    const match = object.name === name || object.name.startsWith(`${name}_`);
    if (!match) return;
    if (!found || (object as Mesh).isMesh) found = object;
  });
  return found;
}

export function mountHandbrake(model: Object3D, lift: { value: number }): Object3D {
  const pivot = new Group();
  pivot.name = "HandbrakePivot";
  pivot.position.copy(PIVOT);
  model.add(pivot);
  for (const name of RIGID) {
    const part = findPart(model, name);
    if (!part) continue;
    part.name = name;
    pivot.attach(part);
  }

  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uLift = lift;
    shader.uniforms.uPivot = { value: PIVOT };
    shader.uniforms.uAngle = { value: HANDBRAKE_LIFT };
    shader.vertexShader = inject(shader.vertexShader, false);
  };
  depth.customProgramCacheKey = () => "handbrake-leather-depth-v19";

  model.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !SOFT.has(mesh.name)) return;
    const material = mesh.material as Material;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uLift = lift;
      shader.uniforms.uPivot = { value: PIVOT };
      shader.uniforms.uAngle = { value: HANDBRAKE_LIFT };
      shader.vertexShader = inject(shader.vertexShader);
    };
    material.customProgramCacheKey = () => "handbrake-leather-v20";
    mesh.customDepthMaterial = depth;
  });

  return pivot;
}

export function raiseHandbrake(pivot: Object3D, amount: number) {
  pivot.position.copy(PIVOT);
  pivot.rotation.set(amount * HANDBRAKE_LIFT, 0, 0);
}
