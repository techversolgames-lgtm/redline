import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { getQuality } from "./quality";
import { swatchTexture } from "./swatchTextures";

// Millimetres. Loft a closed cross-section along a spine; duplicate the last
// vertex for the leather UV seam but share its normal with the first.
export function loft(
  steps: number,
  sides: number,
  section: (i: number, angle: number) => Vector3,
  length: number,
  girth: number,
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const stride = sides + 1;
  // Same mm-per-UV on both axes so leather grain stays square on the rim/spokes.
  const tile = 84;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= sides; j++) {
      const p = section(i, (j / sides) * Math.PI * 2);
      pos.push(p.x, p.y, p.z);
      uv.push((i / steps) * (length / tile), (j / sides) * (girth / tile));
      const k = i * stride + j;
      if (i < steps && j < sides) index.push(k, k + 1, k + stride, k + 1, k + stride + 1, k + stride);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normal = geo.attributes.normal;
  for (let k = 0; k < normal.count; k += stride) {
    const n = new Vector3()
      .fromBufferAttribute(normal, k)
      .add(new Vector3().fromBufferAttribute(normal, k + sides))
      .normalize();
    normal.setXYZ(k, n.x, n.y, n.z);
    normal.setXYZ(k + sides, n.x, n.y, n.z);
  }
  return geo;
}

const round = (n: number, exponent: number) => Math.sign(n) * Math.abs(n) ** exponent;

export function wheelSpokes(count: 3 | 4) {
  // Angles measured clockwise from twelve o'clock, widths at the rim.
  const side = { angle: 1.52, width: 26, lower: false };
  const bottom = { angle: count === 3 ? Math.PI : 2.4, width: count === 3 ? 36 : 24, lower: true };
  return [side, { ...side, angle: -side.angle }, bottom, ...(count === 4 ? [{ ...bottom, angle: -bottom.angle }] : [])];
}

export function wheelBody(count: 3 | 4, primary: MeshStandardMaterial, secondary: MeshStandardMaterial, audi: boolean) {
  const body = new Group();
  const graphite = new MeshStandardMaterial({
    color: "#2a2b2e",
    roughness: 0.7,
    envMapIntensity: 0.26,
    bumpMap: swatchTexture("/clrchart/Black.webp"),
    bumpScale: 0.1,
  });
  const recess = new MeshStandardMaterial({ color: "#0d0e11", roughness: 0.56, envMapIntensity: 0.18 });
  const key = new MeshStandardMaterial({ color: "#26272b", roughness: 0.42, envMapIntensity: 0.34 });
  const metal = new MeshStandardMaterial({ color: "#e2e5e9", metalness: 0.86, roughness: 0.26, envMapIntensity: 0.9 });
  const print = new MeshStandardMaterial({ color: "#c2c6cc", roughness: 0.62 });
  const four = count === 4;
  const spokeList = wheelSpokes(count);

  const quality = getQuality();
  // Leather wrap continues onto the spokes — same as RedlineGoods product photos.
  for (const { angle, width, lower } of spokeList) {
    const spoke = new Group();
    spoke.rotation.z = Math.PI / 2 - angle;
    body.add(spoke);
    const cover = lower && !four ? primary : secondary;
    const spokeSteps = quality.spokeSteps;
    const geometry = loft(
      spokeSteps,
      quality.spokeSides,
      (i, a) => {
        const t = i / spokeSteps;
        const base = MathUtils.smoothstep(t, 0, 0.58);
        const flare = MathUtils.smoothstep(t, 0.72, 1);
        const halfWidth = width + (lower ? 11 : 18) * (1 - base) + 11 * flare ** 2;
        const halfDepth = 13.5 + 7.5 * (1 - base) + 2 * flare;
        const y = halfWidth * round(Math.cos(a), 0.62);
        const z = halfDepth * round(Math.sin(a), 0.62) - 16 * (1 - t) ** 2 - 1.5;
        return new Vector3(48 + t * 124 - (y * y * t) / 360, y, z);
      },
      124,
      140,
    );
    const mesh = new Mesh(geometry, cover);
    mesh.name = "Wrapped_Spoke";
    spoke.add(mesh);
  }

  // Layered hub: rear boss, airbag pad, brightwork and horn face.
  function cushion(name: string, material: MeshStandardMaterial, profile: number[][], shield = four) {
    const geometry = loft(
      profile.length - 1,
      quality.tier === "low" ? 48 : quality.tier === "medium" ? 64 : 96,
      (i, angle) => {
        const [r, z] = profile[i];
        const y = round(Math.sin(angle), shield ? 0.58 : 1);
        const x = round(Math.cos(angle), shield ? 0.58 : 1);
        return new Vector3(r * x * (shield ? 0.94 + y * 0.13 : 1), r * y - (shield ? 9 : 4), z);
      },
      110,
      380,
    );
    const part = new Mesh(geometry, material);
    part.name = name;
    body.add(part);
  }
  cushion("Steering_Boss", recess, [
    [0, -78],
    [36, -78],
    [42, -74],
    [45, -52],
    [68, -38],
    [74, -24],
    [75, -6],
    [64, -2],
    [0, -2],
  ]);
  cushion("Airbag_Pad", graphite, [
    [66, -26],
    [78, -20],
    [81, -10],
    [81, 2],
    [79, 10],
    [74, 15],
    [62, 18],
    [44, 20],
    [0, 20],
  ]);
  cushion("Horn_Reveal", recess, [
    [53, 16],
    [52, 19],
    [51, 20],
    [0, 20],
  ]);
  cushion("Satin_Bezel", metal, [
    [51, 19],
    [50.4, 21],
    [49, 22.2],
    [46.8, 22.3],
    [45.8, 21],
    [45.2, 19],
  ]);
  cushion("Horn_Face", graphite, [
    [45, 19],
    [44.5, 22],
    [42.5, 24],
    [36, 26],
    [22, 27.5],
    [0, 28],
  ]);
  if (audi) {
    for (const offset of [-1.5, -0.5, 0.5, 1.5]) {
      const ring = new Mesh(new TorusGeometry(8.8, 1.15, 10, 48), metal);
      ring.position.set(offset * 14.2, four ? -6 : -2.5, 28.8 - Math.abs(offset) * 0.5);
      ring.rotation.y = offset * 0.04;
      body.add(ring);
    }
  }

  // Multifunction key pods on the horizontal spokes.
  for (const side of [-1, 1]) {
    const pod = new Group();
    pod.position.set(102 * side, 2, 11);
    pod.rotation.z = -side * 0.05;
    pod.rotation.y = -side * 0.07;
    body.add(pod);
    function block(x: number, y: number, z: number, w: number, h: number, d: number, r: number, material: MeshStandardMaterial) {
      const button = new Mesh(new RoundedBoxGeometry(w, h, d, 3, r), material);
      button.position.set(x * side, y, z);
      pod.add(button);
      return button;
    }
    block(0, 0, -3.5, 66, 36, 12, 5.5, metal);
    block(0, 0, -2, 64, 33.5, 12, 5.5, recess);
    for (const sign of [-1, 1]) {
      block(-9.5, sign * 7, 3.1, 27, 13, 3.8, 1.7, key);
      block(-9.5, sign * 7, 5.2, 5.5, 0.85, 0.4, 0.2, print);
      if (sign > 0) block(-9.5, sign * 7, 5.2, 0.85, 5.5, 0.4, 0.2, print);
      for (const dir of [-1, 1]) {
        block(16 + dir * 1.3, 10.5 * sign, 4, 3.5, 0.75, 0.35, 0.2, print).rotation.z = -side * dir * sign * 0.55;
      }
    }
    block(16, 0, 3.8, 17, 13, 6.5, 2.8, key);
    for (let i = -3; i <= 3; i++) block(16, i * 1.6, 7.1, 13, 0.6, 0.55, 0.24, i === 0 ? metal : recess);
  }
  return body;
}
