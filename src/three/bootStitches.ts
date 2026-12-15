import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { CENTER, HEIGHT, type BootPanel } from "./bootSurface";

type Sample = { point: Vector3; normal: Vector3 };
type Path = (fraction: number) => Sample;
const SIDES = 6;
const COUNT = 32;
const STEP = (HEIGHT - 2) / COUNT;

// One indexed mesh per cover, including multicolour seams.
export class StitchBatch {
  constructor(private unitsPerMM = 0.001) {}
  private points: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  stitch(path: Path, hex: string, radius = 0.43, lift = 0) {
    const color = new Color(hex);
    const rings = Array.from({ length: 7 }, (_, i) => path(i / 6));
    for (let i = 0; i < rings.length; i++) {
      const { point, normal } = rings[i];
      const along = new Vector3().subVectors(rings[Math.min(6, i + 1)].point, rings[Math.max(0, i - 1)].point);
      const across = new Vector3().crossVectors(along, normal).normalize();
      const end = i === 0 || i === 6;
      const height = lift + (end ? -0.14 : 0.15 + 0.17 * Math.sin(Math.PI * i / 6));
      const size = radius * (end ? 0.48 : 1);
      const first = this.points.length / 3;
      for (let j = 0; j < SIDES; j++) {
        const angle = j * Math.PI * 2 / SIDES;
        const n = normal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.sin(angle));
        const p = point.clone().addScaledVector(normal, height * this.unitsPerMM).addScaledVector(n, size * this.unitsPerMM);
        this.points.push(p.x, p.y, p.z);
        this.normals.push(n.x, n.y, n.z);
        this.colors.push(color.r, color.g, color.b);
        if (!i) continue;
        const a = first + j, b = first + (j + 1) % SIDES;
        this.indices.push(a - SIDES, b - SIDES, a, a, b - SIDES, b);
      }
    }
  }

  mesh(name = "Boot_Stitches") {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.points, 3));
    geometry.setAttribute("normal", new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.52, envMapIntensity: 0.24 }));
    mesh.name = name;
    return mesh;
  }
}

export class BootStitches extends StitchBatch {
  row(panel: BootPanel, x: (y: number) => number, hex: string, radius = 0.43, lift = 0) {
    for (let i = 0; i < COUNT; i++) {
      this.stitch((t) => {
        const y = 1 + (i + 0.86 * t) * STEP;
        return panel.sample(x(y), y);
      }, hex, radius, lift);
    }
  }
}

export function lace(join: [BootPanel, BootPanel], stitches: BootStitches, colors: [string] | [string, string]) {
  const across = (offset: number, y: number) => {
    const panel = join[offset < 0 ? 0 : 1];
    return panel.sample((offset < 0 ? 1 : -1) * panel.width(y) + offset, y);
  };
  for (let i = 0; i < COUNT; i++) {
    const y = 1 + i * STEP;
    if (colors.length === 1) {
      stitches.stitch((t) => across((i % 2 ? -1 : 1) * (6 * t - 3), y + STEP * t), colors[0], 0.44, 0.18);
    } else {
      // Baseball: paired diagonal bites meet at a common spine.
      for (const sign of [-1, 1]) {
        stitches.stitch((t) => across(sign * (3.9 * t - 0.15), y + 2.2 * t), colors[sign < 0 ? 0 : 1], 0.49);
      }
    }
  }
}

const PITCH = 32;
const SLOPE = 0.82;

export function padding(parallel: boolean) {
  const puff = (distance: number) => Math.sin(Math.PI * distance / PITCH) ** 2;
  return (x: number, y: number) => parallel
    ? 2.4 * puff(x + PITCH / 2)
    : 2.9 * Math.sqrt(puff(x + y * SLOPE) * puff(x - y * SLOPE));
}

export function quilt(panel: BootPanel, stitches: BootStitches, color: string, parallel: boolean, bandHalfColumns: number) {
  // Draw in flat pattern space and trim each line to the tapered seam allowance.
  for (const slope of parallel ? [0] : [-SLOPE, SLOPE]) {
    const step = 4 / Math.hypot(1, slope);
    const range = Math.ceil((panel.width(0) + HEIGHT * Math.abs(slope)) / PITCH);
    for (let line = -range; line <= range; line++) {
      const x = (y: number) => (line + (parallel ? 0.5 : 0)) * PITCH + slope * y;
      for (let y = 1; y + step < HEIGHT; y += step) {
        const inside = (v: number) => Math.abs(x(v)) < panel.width(v) - 3.2 &&
          (!bandHalfColumns || Math.abs(x(v)) > panel.column(CENTER + bandHalfColumns, v) + 0.5);
        if (!inside(y) || !inside(y + step)) continue;
        stitches.stitch((t) => {
          const v = y + step * t * 0.84;
          return panel.sample(x(v), v);
        }, color, 0.36);
      }
    }
  }
}
