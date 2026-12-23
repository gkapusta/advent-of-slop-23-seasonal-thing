// Turns a distance function into a mesh (surface nets), and grows fur on meshes.
import * as THREE from 'three';

export type Field = (x: number, y: number, z: number) => number;

export const len = Math.hypot;
export const ball = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx): number => {
  const k = len((x - cx) / rx, (y - cy) / ry, (z - cz) / rz);
  return (k - 1) * Math.min(rx, ry, rz);
};
export const rod = (x: number, y: number, z: number, a: readonly number[], b: readonly number[], ra: number, rb = ra): number => {
  const [ax, ay, az] = a as [number, number, number];
  const [bx, by, bz] = b as [number, number, number];
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const h = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return len(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - ra - (rb - ra) * h;
};
export const melt = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
export const carve = (a: number, b: number, k: number): number => -melt(-a, b, k);

export function sculpt(f: Field, min: readonly [number, number, number], max: readonly [number, number, number], step: number): THREE.BufferGeometry {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1;
  const ny = Math.ceil((max[1] - min[1]) / step) + 1;
  const nz = Math.ceil((max[2] - min[2]) / step) + 1;
  const v = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const id = new Int32Array(v.length).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let n = 0;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        for (let e = 0; e < 12; e++) {
          const axis = e >> 2;
          const p = e & 1;
          const q = (e >> 1) & 1;
          const a = axis === 0 ? [0, p, q] : axis === 1 ? [p, 0, q] : [p, q, 0];
          const b = [...a];
          b[axis] = 1;
          const va = v[at(i + a[0]!, j + a[1]!, k + a[2]!)]!;
          const vb = v[at(i + b[0]!, j + b[1]!, k + b[2]!)]!;
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += a[0]! + (b[0]! - a[0]!) * t;
          sy += a[1]! + (b[1]! - a[1]!) * t;
          sz += a[2]! + (b[2]! - a[2]!) * t;
          n++;
        }
        if (!n) continue;
        id[at(i, j, k)] = pos.length / 3;
        pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step);
      }
    }
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const o = v[at(i, j, k)]! < 0;
        if (o !== v[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, !o);
        if (o !== v[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!, !o);
        if (o !== v[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, !o);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const nor: number[] = [];
  const h = step * 0.6;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i]!;
    const y = pos[i + 1]!;
    const z = pos[i + 2]!;
    const n = new THREE.Vector3(f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)).normalize();
    nor.push(n.x, n.y, n.z);
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** One hair: a thin bent blade, dark at the root. */
function hair(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const rows = [
    [0, 1, 0.16],
    [0.45, 0.8, 0.62],
    [0.8, 0.42, 0.95],
    [1, 0, 1],
  ] as const;
  for (const [y, w, c] of rows) {
    for (const s of [-1, 1]) {
      pos.push(s * w * 0.5, y, y * y * 0.28);
      nor.push(s * 0.45, 0.9, 0.2);
      col.push(c, c, c);
    }
  }
  for (let r = 0; r < 3; r++) idx.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 1, r * 2 + 3, r * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const HAIR = hair();
const FUR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });

export interface Coat {
  count: number;
  length: number;
  width: number;
  /** Which way it lies, in the space of the part. */
  comb: THREE.Vector3;
  lie: number;
  /** 0 bare to 1 full, for a point on the skin. */
  where?: (p: THREE.Vector3, n: THREE.Vector3) => number;
  tint?: THREE.Color;
}

export function fur(g: THREE.BufferGeometry, coat: Coat, rnd: () => number): THREE.InstancedMesh {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const ix = g.getIndex()!;
  const tris = ix.count / 3;
  const sum = new Float32Array(tris);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < tris; t++) {
    a.fromBufferAttribute(p, ix.getX(t * 3));
    b.fromBufferAttribute(p, ix.getX(t * 3 + 1)).sub(a);
    c.fromBufferAttribute(p, ix.getX(t * 3 + 2)).sub(a);
    total += b.cross(c).length();
    sum[t] = total;
  }
  const mesh = new THREE.InstancedMesh(HAIR, FUR, coat.count);
  const at = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  let k = 0;
  for (let tries = 0; tries < coat.count * 8 && k < coat.count; tries++) {
    const want = rnd() * total;
    let lo = 0;
    let hi = tris - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sum[mid]! < want) lo = mid + 1;
      else hi = mid;
    }
    const i0 = ix.getX(lo * 3);
    at.fromBufferAttribute(p, i0).lerp(b.fromBufferAttribute(p, ix.getX(lo * 3 + 1)), rnd() * 0.7).lerp(c.fromBufferAttribute(p, ix.getX(lo * 3 + 2)), rnd() * 0.5);
    nn.fromBufferAttribute(n, i0);
    const w = coat.where ? coat.where(at, nn) : 1;
    if (rnd() > w) continue;
    // Matted: hairs near each other lean the same way.
    const q = 34;
    const clump = Math.sin(at.x * q + Math.sin(at.y * q * 1.3) * 2) + Math.sin(at.z * q * 1.1 + at.y * q);
    dir.copy(nn).multiplyScalar(1 - coat.lie).addScaledVector(coat.comb, coat.lie);
    dir.x += clump * 0.16 + (rnd() - 0.5) * 0.35;
    dir.y += (rnd() - 0.5) * 0.3;
    dir.z += (rnd() - 0.5) * 0.35;
    dir.normalize();
    side.crossVectors(dir, nn);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize().applyAxisAngle(dir, (rnd() - 0.5) * 1.8);
    fwd.crossVectors(side, dir);
    const l = coat.length * (0.45 + rnd() * 0.8) * (0.45 + 0.55 * w);
    m.makeBasis(side.multiplyScalar(coat.width * (0.6 + rnd() * 0.8)), dir.multiplyScalar(l), fwd.multiplyScalar(l)).setPosition(at.addScaledVector(nn, -0.002));
    mesh.setMatrixAt(k, m);
    const v = 0.7 + rnd() * 0.55 + clump * 0.08;
    tint.copy(coat.tint ?? new THREE.Color(0.5, 0.48, 0.44)).multiplyScalar(v);
    mesh.setColorAt(k, tint);
    k++;
  }
  mesh.count = k;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
