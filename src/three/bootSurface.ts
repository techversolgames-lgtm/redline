import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3, type Mesh } from "three";

// 02-contrasting-thread.glb: two separate grids per leather mesh. UVs describe
// the flat pattern, including nonuniform seam allowances. Stop before the UV
// repeat at the rolled collar. Coordinates for the sewing routines are in mm.
const COLUMNS = 47;
const ROWS = 74;
const LAST = 64;
const U_MM = 26;
const V_MM = 24;
export const CENTER = (COLUMNS - 1) / 2;
export const HEIGHT = 5.75 * V_MM;

export function isBootPanel(mesh: Mesh) {
  const { uv, position, normal } = mesh.geometry.attributes;
  return position.count === 2 * ROWS * COLUMNS && !!normal && !!uv &&
    uv.getY(COLUMNS * LAST) === 5.75 && uv.getY(COLUMNS * ROWS) === 0;
}

function interval(value: number, last: number, at: (i: number) => number) {
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at(mid) <= value) lo = mid;
    else hi = mid;
  }
  return lo;
}

export class BootPanel {
  private start: number;
  private geometry: BufferGeometry;
  side: "main" | "accent";

  constructor(mesh: Mesh, index: number) {
    this.geometry = mesh.geometry;
    this.start = index * COLUMNS * ROWS;
    this.side = mesh.name === "Leather_Main" ? "main" : "accent";
  }

  private x(i: number) {
    return this.geometry.attributes.uv.getX(i) * U_MM;
  }

  private y(i: number) {
    return this.geometry.attributes.uv.getY(i) * V_MM;
  }

  private row(y: number) {
    const i = this.start + COLUMNS * interval(y, LAST, (r) => this.y(this.start + r * COLUMNS));
    const t = MathUtils.clamp((y - this.y(i)) / (this.y(i + COLUMNS) - this.y(i)), 0, 1);
    return { i, t };
  }

  column(c: number, y: number) {
    const { i, t } = this.row(y);
    return MathUtils.lerp(this.x(i + c), this.x(i + c + COLUMNS), t);
  }

  width(y: number) {
    return this.column(COLUMNS - 1, y);
  }

  // Locate the exact triangle on the wrinkled shell rather than approximating
  // the boot by a cone. Each cell is split from lower left to upper right.
  sample(x: number, y: number) {
    const { i, t } = this.row(y);
    const edge = (c: number) => MathUtils.lerp(this.x(i + c), this.x(i + c + COLUMNS), t);
    const c = interval(x, COLUMNS - 1, edge);
    const a = i + c;
    const d = a + COLUMNS + 1;
    const diagonal = MathUtils.lerp(this.x(a), this.x(d), t);
    const right = x >= diagonal;
    const b = right ? a + 1 : a + COLUMNS;
    const weight = MathUtils.clamp((x - diagonal) / (this.x(b) - this.x(right ? a : d)), 0, right ? 1 - t : t);
    const wa = 1 - t - (right ? weight : 0);
    const wd = t - (right ? 0 : weight);
    const read = (key: "position" | "normal") => {
      const data = this.geometry.attributes[key];
      return new Vector3(
        wa * data.getX(a) + weight * data.getX(b) + wd * data.getX(d),
        wa * data.getY(a) + weight * data.getY(b) + wd * data.getY(d),
        wa * data.getZ(a) + weight * data.getZ(b) + wd * data.getZ(d),
      );
    };
    return { point: read("position"), normal: read("normal").normalize() };
  }

  // Only called on a private geometry clone. Fade the padding into the
  // original joins so neighbouring panels still meet at the same positions.
  pad(relief: (x: number, y: number) => number) {
    const { position, normal } = this.geometry.attributes;
    for (let row = 1; row < LAST; row++) {
      const first = this.start + row * COLUMNS;
      const y = this.y(first);
      const width = this.x(first + COLUMNS - 1);
      for (let c = 1; c < COLUMNS - 1; c++) {
        const i = first + c;
        const x = this.x(i);
        const fade = MathUtils.smoothstep(Math.min(y, HEIGHT - y, width - Math.abs(x)), 0, 8);
        const point = new Vector3().fromBufferAttribute(position, i);
        point.addScaledVector(new Vector3().fromBufferAttribute(normal, i), relief(x, y) * fade * 0.001);
        position.setXYZ(i, point.x, point.y, point.z);
      }
    }
  }

  // Use the shell's own subdivision and normals for a flush leather insert.
  band(left: number, right: number) {
    const { position, normal } = this.geometry.attributes;
    const points: number[] = [], normals: number[] = [], uv: number[] = [], indices: number[] = [];
    const stride = right - left + 1;
    for (let r = 0; r <= LAST; r++) {
      for (let c = left; c <= right; c++) {
        const i = this.start + r * COLUMNS + c;
        const n = new Vector3().fromBufferAttribute(normal, i);
        const p = new Vector3().fromBufferAttribute(position, i).addScaledVector(n, 0.00018);
        points.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
        uv.push((c - left) / (right - left) / 3, this.y(i) / 108);
        const j = r * stride + c - left;
        if (r < LAST && c < right) indices.push(j, j + 1, j + stride + 1, j, j + stride + 1, j + stride);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
    geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    return geometry;
  }
}
