// IT. A starved winter animal about as tall as a chair: white matted fur, a face and hands black with frostbite,
// twigs for antlers, teeth of ice, and one red and one green eye.
import * as THREE from 'three';
import { ball, carve, fur, melt, rod, sculpt, type Field } from './sculpt';

let seed = 7;
const rnd = (): number => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

export interface Pose {
  /** Height of the hips, how far the back leans forward, and a turn of the shoulders. */
  hip: number;
  lean: number;
  twist: number;
  yaw: number;
  pitch: number;
  roll: number;
  jaw: number;
  /** Hands and feet, in the space of the whole animal. Left is +x. */
  lh: THREE.Vector3;
  rh: THREE.Vector3;
  lf: THREE.Vector3;
  rf: THREE.Vector3;
  /** 0 is a flat hand, 1 a fist. */
  curl: number;
}

export const pose = (p: Partial<Pose> = {}): Pose => ({
  hip: 0.27, lean: 0.55, twist: 0, yaw: 0, pitch: 0, roll: 0, jaw: 0.08, curl: 0.45,
  lh: V(0.2, 0.12, 0.26), rh: V(-0.2, 0.12, 0.26), lf: V(0.1, 0.02, 0.02), rf: V(-0.1, 0.02, 0.02), ...p,
});

const headField: Field = (x0, y, z) => {
  const x = Math.abs(x0);
  let d = ball(x, y, z, 0, 0.12, -0.12, 0.82, 0.86, 0.95);
  d = melt(d, ball(x, y, z, 0.46, -0.16, 0.5, 0.34, 0.3, 0.34), 0.3);
  // A long, narrow muzzle, sunken along the sides.
  d = melt(d, rod(x, y, z, [0, -0.02, 0.55], [0, -0.24, 1.22], 0.32, 0.19), 0.24);
  d = melt(d, ball(x, y, z, 0.17, -0.36, 1.02, 0.2, 0.15, 0.32), 0.12);
  // Brows that meet low in the middle.
  d = melt(d, rod(x, y, z, [0.1, 0.24, 0.84], [0.62, 0.55, 0.5], 0.13, 0.1), 0.14);
  d = carve(d, ball(x, y, z, 0.37, 0.16, 0.8, 0.22, 0.2, 0.26), 0.1);
  d = carve(d, rod(x, y, z, [0.34, -0.18, 0.95], [0.6, -0.45, 0.45], 0.07), 0.12);
  d = carve(d, ball(x, y, z, 0.085, -0.18, 1.42, 0.05, 0.035, 0.08), 0.04);
  d = Math.max(d, -(y + 0.44));
  // Skin drawn tight: shallow wrinkles over the muzzle.
  d += Math.sin(y * 34 + x * 9 + z * 13) * 0.009 * Math.max(0, z);
  return d;
};
const jawField: Field = (x0, y, z) => {
  const x = Math.abs(x0);
  let d = rod(x, y, z, [0.6, -0.42, 0.02], [0.2, -0.62, 0.98], 0.15, 0.12);
  d = melt(d, rod(x, y, z, [0, -0.62, 1.02], [0.18, -0.62, 0.96], 0.12), 0.14);
  d = melt(d, ball(x, y, z, 0, -0.68, 0.5, 0.42, 0.09, 0.5), 0.14);
  return carve(d, ball(x, y, z, 0, -0.42, 0.5, 0.38, 0.16, 0.5), 0.08);
};
const earField: Field = (x, y, z) => {
  const d = rod(x, y, z, [0, 0, 0], [0.85, -0.2, -0.2], 0.17, 0.03);
  return carve(d, rod(x, y, z, [0.1, 0.02, 0.17], [0.7, -0.14, 0.02], 0.1, 0.03), 0.06);
};
const bodyField: Field = (x, y, z) => {
  let d = ball(x, y, z, 0, 0.02, 0, 0.1, 0.1, 0.09);
  d = melt(d, ball(x, y, z, 0, 0.2, -0.015, 0.135, 0.14, 0.11), 0.1);
  d = melt(d, rod(x, y, z, [-0.11, 0.28, 0], [0.11, 0.28, 0], 0.055), 0.08);
  return melt(d, rod(x, y, z, [0, 0.28, 0], [0, 0.36, 0.06], 0.06, 0.05), 0.06);
};

const FACE = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, clearcoat: 0.3, clearcoatRoughness: 0.5 });
const SKIN = new THREE.MeshPhysicalMaterial({ color: 0x17120f, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45, specularIntensity: 0.8 });
const FACE_PLAIN = new THREE.MeshPhysicalMaterial({ color: 0x100c0a, roughness: 0.72, clearcoat: 0.08, side: THREE.DoubleSide });
const UNDER = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 1 });
const ICE = new THREE.MeshPhysicalMaterial({ color: 0xcfe2ea, roughness: 0.12, transparent: true, opacity: 0.88, emissive: 0x20303a, clearcoat: 1 });
const TWIG = new THREE.MeshStandardMaterial({ color: 0x4a382a, roughness: 0.95 });
const MOUTH = new THREE.MeshStandardMaterial({ color: 0x3a0707, roughness: 0.35 });
export const RED = new THREE.Color(1, 0.06, 0.03);
export const GREEN = new THREE.Color(0.08, 1, 0.16);

/** Black skin with frost settled in the creases and on top. */
function frost(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 21;
    const y = p.getY(i) * 21;
    const z = p.getZ(i) * 21;
    const s = Math.sin(x + Math.sin(y * 1.7) * 1.5) * Math.sin(y * 1.3 + Math.sin(z * 1.9)) * Math.sin(z * 1.1 + x * 0.6);
    const f = Math.max(0, n.getY(i) * 0.5 + s * 0.7 - 0.12) * 0.2;
    col.push(0.02 + f * 0.8, 0.016 + f * 0.86, 0.014 + f * 0.95);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** A glass eye: bright round the slit, dark at the rim, streaked. */
function iris(c: THREE.Color): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const x = cv.getContext('2d')!;
  const rgb = (m: number, w = 0): string => `rgb(${[c.r, c.g, c.b].map((v) => Math.round(255 * Math.min(1, v * m + w))).join(',')})`;
  x.fillStyle = '#050101';
  x.fillRect(0, 0, 512, 512);
  // The front of the sphere is a quarter of the way along the texture, which is twice as wide as it is high.
  x.setTransform(0.5, 0, 0, 1, 128, 256);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 165);
  g.addColorStop(0, rgb(1, 0.4));
  g.addColorStop(0.3, rgb(1, 0.08));
  g.addColorStop(0.72, rgb(0.42));
  g.addColorStop(1, rgb(0.05));
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, 165, 0, 7);
  x.fill();
  for (let i = 0; i < 130; i++) {
    const a = rnd() * 6.283;
    x.strokeStyle = i % 2 ? 'rgba(0,0,0,.35)' : rgb(1, 0.3);
    x.globalAlpha = 0.5;
    x.lineWidth = 1 + rnd() * 2;
    x.beginPath();
    x.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    x.lineTo(Math.cos(a + 0.1) * (80 + rnd() * 75), Math.sin(a + 0.1) * (80 + rnd() * 75));
    x.stroke();
  }
  x.globalAlpha = 1;
  x.fillStyle = '#000';
  x.beginPath();
  x.ellipse(0, 0, 20, 112, 0, 0, 7);
  x.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bone(a: number, ra: number, rb: number, mat: THREE.Material, hairs: number, l: number): THREE.Group {
  const g = new THREE.CylinderGeometry(rb, ra, a, 9, 4, false).translate(0, a / 2, 0);
  const grp = new THREE.Group();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  grp.add(m);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(rb * 1.12, 10, 8), mat);
  knob.position.y = a;
  grp.add(knob);
  if (hairs) grp.add(fur(g, { count: hairs, length: l, width: 0.0026, comb: V(0, 0.75, -0.6), lie: 0.62 }, rnd));
  return grp;
}

interface Hand {
  group: THREE.Group;
  joints: THREE.Object3D[];
}
/** Long fingers along +z, palm towards -y. */
function hand(s: number, size: number, fingers: number): Hand {
  const group = new THREE.Group();
  const joints: THREE.Object3D[] = [];
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), SKIN);
  palm.scale.set(0.036 * size, 0.017 * size, 0.042 * size);
  palm.position.z = 0.022 * size;
  palm.castShadow = true;
  group.add(palm);
  for (let f = 0; f < fingers; f++) {
    const thumb = f === fingers - 1;
    const spread = thumb ? -s * 1.05 : (f - (fingers - 2) / 2) * 0.3 * s;
    let parent: THREE.Object3D = new THREE.Group();
    parent.position.set(thumb ? -s * 0.024 * size : (f - (fingers - 2) / 2) * 0.023 * s * size, 0, (thumb ? 0.012 : 0.05) * size);
    parent.rotation.y = spread;
    group.add(parent);
    for (let k = 0; k < 3; k++) {
      const l = (thumb ? 0.03 : 0.045 - k * 0.006) * size;
      const r = (0.0092 - k * 0.0017) * size;
      const j = new THREE.Group();
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r, l, 7).rotateX(Math.PI / 2).translate(0, 0, l / 2), SKIN);
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(r * 1.28, 8, 6), SKIN);
      seg.castShadow = true;
      j.add(seg, knuckle);
      parent.add(j);
      joints.push(j);
      const next = new THREE.Group();
      next.position.z = l;
      j.add(next);
      if (k === 2) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(r * 0.85, 0.034 * size, 6).rotateX(Math.PI / 2).translate(0, 0, 0.014 * size), ICE);
        claw.rotation.x = 0.35;
        next.add(claw);
      }
      parent = next;
    }
  }
  return { group, joints };
}

function antler(s: number): THREE.Group {
  const g = new THREE.Group();
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, l: number, r: number, depth: number): void => {
    const pts = [from.clone()];
    const d = dir.clone().normalize();
    const p = from.clone();
    for (let i = 0; i < 5; i++) {
      p.addScaledVector(d, l / 5);
      pts.push(p.clone());
      d.add(V((rnd() - 0.5) * 0.5, 0.12 + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.4)).normalize();
      if (depth < 2 && i > 0 && i < 4 && rnd() < 0.85) branch(p, d.clone().add(V((rnd() - 0.35) * 1.5 * s, 0.4, (rnd() - 0.5) * 1.6)), l * (0.42 + rnd() * 0.2), r * 0.55, depth + 1);
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, r, 6);
    const pos = tube.getAttribute('position');
    for (let i = 0; i <= 10; i++) {
      const c = new THREE.CatmullRomCurve3(pts).getPointAt(i / 10);
      for (let k = 0; k <= 6; k++) {
        const n = i * 7 + k;
        const t = 1 - (i / 10) * 0.8;
        pos.setXYZ(n, c.x + (pos.getX(n) - c.x) * t, c.y + (pos.getY(n) - c.y) * t, c.z + (pos.getZ(n) - c.z) * t);
      }
    }
    const m = new THREE.Mesh(tube, TWIG);
    m.castShadow = true;
    g.add(m);
  };
  branch(V(s * 0.38, 0.72, 0.05), V(s * 0.62, 1, -0.25), 1.35, 0.075, 0);
  return g;
}

const UP = V(0, 1, 0);
const tmp = V();

export class Thing {
  readonly root = new THREE.Group();
  readonly head = new THREE.Group();
  readonly eyes: THREE.Mesh[] = [];
  private readonly jaw = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly limbs: { a: THREE.Group; b: THREE.Group; la: number; lb: number; end: Hand; arm: boolean; s: number }[] = [];
  private readonly glow: THREE.PointLight;
  /** What it is doing now. Every frame it moves towards `want`. */
  now = pose();
  want = pose();
  /** Brightness of the eyes, and how far they are open. */
  shine = 1;
  open = 1;
  private nextBlink = 2;

  constructor() {
    const body = sculpt(bodyField, [-0.24, -0.14, -0.18], [0.24, 0.46, 0.2], 0.014);
    const bodyMesh = new THREE.Mesh(body, UNDER);
    bodyMesh.castShadow = true;
    this.torso.add(bodyMesh, fur(body, { count: 15000, length: 0.08, width: 0.0027, comb: V(0, -0.9, -0.35), lie: 0.6 }, rnd));

    const skull = sculpt(headField, [-1.05, -0.62, -1.2], [1.05, 1.1, 1.6], 0.03);
    const face = new THREE.Mesh(frost(skull), FACE);
    face.castShadow = true;
    const bare = (p: THREE.Vector3): number => {
      const eye = Math.hypot(Math.abs(p.x) - 0.37, p.y - 0.16, (p.z - 0.8) * 0.8);
      return Math.min(1, Math.max(0, (0.62 - p.z) * 2.2 + Math.max(0, p.y - 0.4) * 1.5)) * Math.min(1, Math.max(0, eye - 0.3) * 6);
    };
    const mane = fur(skull, { count: 10000, length: 0.66, width: 0.021, comb: V(0, -0.35, -0.95), lie: 0.62, where: bare }, rnd);
    this.head.add(face, mane);

    const chin = sculpt(jawField, [-0.9, -0.95, -0.25], [0.9, -0.3, 1.3], 0.042);
    chin.translate(0, 0.36, 0);
    this.jaw.position.y = -0.36;
    const chinMesh = new THREE.Mesh(frost(chin), FACE);
    this.jaw.add(chinMesh, fur(chin, { count: 700, length: 0.55, width: 0.036, comb: V(0, -0.9, -0.3), lie: 0.6, where: (p, n) => (n.y < -0.3 ? 0.9 - Math.max(0, p.z - 0.5) : 0) }, rnd));
    this.head.add(this.jaw);
    const throat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), MOUTH);
    throat.scale.set(1, 0.4, 1.35);
    throat.position.set(0, -0.44, 0.42);
    this.head.add(throat);

    // Teeth along both jaws: uneven icicles.
    for (const up of [true, false]) {
      const n = up ? 17 : 14;
      for (let i = 0; i < n; i++) {
        const t = (i / (n - 1)) * 2 - 1;
        const x = Math.sign(t) * (Math.abs(t) < 0.4 ? Math.abs(t) * 0.55 : 0.22 + (Math.abs(t) - 0.4) * 0.42);
        const z = 1.14 - Math.max(0, Math.abs(t) - 0.22) * 1.05;
        const l = (0.12 + rnd() * 0.17) * (Math.abs(Math.abs(t) - 0.35) < 0.1 ? 1.6 : 1);
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.03 + rnd() * 0.012, l, 6), ICE);
        tooth.position.set(x * (up ? 1 : 0.92), up ? -0.42 - l / 2 : -0.17 + l / 2, z - (up ? 0 : 0.1));
        tooth.rotation.set((up ? Math.PI : 0) + (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3);
        (up ? this.head : this.jaw).add(tooth);
      }
    }

    // Eyes like two bulbs from a string of lights, with a slit in each.
    [GREEN, RED].forEach((c, i) => {
      const s = i ? -1 : 1;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshBasicMaterial({ map: iris(c) }));
      eye.position.set(s * 0.36, 0.15, 0.74);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.176, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0, roughness: 0.04, transparent: true, opacity: 0.12, clearcoat: 1, specularIntensity: 1 }));
      eye.add(glass);
      // The upper lid hangs low towards the nose.
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.192, 20, 10, 0, 6.283, 0, 1.25), FACE_PLAIN);
      lid.position.copy(eye.position);
      lid.rotation.set(0.36, 0, s * 0.42);
      lid.castShadow = true;
      this.head.add(lid);
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 10, 0, 6.283, 2.25, 0.9), FACE_PLAIN);
      bag.position.copy(eye.position);
      bag.rotation.x = 0.1;
      this.head.add(bag);
      this.eyes.push(eye);
      this.head.add(eye);
      const ear = sculpt(earField, [-0.25, -0.45, -0.45], [1, 0.25, 0.25], 0.045);
      const flap = new THREE.Group();
      flap.add(new THREE.Mesh(ear, SKIN), fur(ear, { count: 420, length: 0.4, width: 0.03, comb: V(0.6, -0.6, -0.4), lie: 0.7, where: (_p, n) => (n.z < 0.2 ? 1 : 0.1) }, rnd));
      flap.position.set(s * 0.72, 0.28, -0.05);
      flap.rotation.y = s > 0 ? 0 : Math.PI;
      if (s < 0) flap.scale.z = -1;
      if (s < 0) flap.children.forEach((m) => ((m as THREE.Mesh).material as THREE.Material).side = THREE.DoubleSide);
      this.head.add(flap, antler(s));
    });
    this.glow = new THREE.PointLight(0xff5a3a, 0, 0.8, 2);
    this.glow.position.set(0, 0.1, 1.6);
    this.head.add(this.glow);
    this.head.scale.setScalar(0.126);
    this.root.add(this.torso, this.head);

    for (const s of [1, -1]) {
      const arm = { a: bone(0.24, 0.034, 0.023, UNDER, 2000, 0.07), b: bone(0.25, 0.024, 0.015, UNDER, 1500, 0.055), la: 0.24, lb: 0.25, end: hand(s, 1.25, 5), arm: true, s };
      const leg = { a: bone(0.18, 0.05, 0.032, UNDER, 1700, 0.06), b: bone(0.18, 0.03, 0.016, UNDER, 1300, 0.05), la: 0.18, lb: 0.18, end: hand(s, 1.15, 4), arm: false, s };
      for (const l of [arm, leg]) {
        this.limbs.push(l);
        this.root.add(l.a, l.b, l.end.group);
      }
    }
    this.root.traverse((o) => (o.frustumCulled = false));
  }

  /** Jump into a pose without passing through the ones between. */
  snap(p: Partial<Pose>): void {
    this.want = pose(p);
    this.now = pose({ ...p, lh: this.want.lh.clone(), rh: this.want.rh.clone(), lf: this.want.lf.clone(), rf: this.want.rf.clone() });
  }

  private reach(from: THREE.Vector3, to: THREE.Vector3, l: (typeof this.limbs)[number], pole: THREE.Vector3): void {
    const d = tmp.subVectors(to, from);
    const max = (l.la + l.lb) * 0.995;
    const dist = Math.min(max, Math.max(0.05, d.length()));
    d.normalize();
    const along = (l.la * l.la - l.lb * l.lb + dist * dist) / (2 * dist);
    const out = Math.sqrt(Math.max(0, l.la * l.la - along * along));
    const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const elbow = from.clone().addScaledVector(d, along).addScaledVector(side, out);
    const end = from.clone().addScaledVector(d, dist);
    l.a.position.copy(from);
    l.a.quaternion.setFromUnitVectors(UP, tmp.subVectors(elbow, from).normalize());
    l.b.position.copy(elbow);
    l.b.quaternion.setFromUnitVectors(UP, tmp.subVectors(end, elbow).normalize());
    l.end.group.position.copy(end);
  }

  update(dt: number, t: number, speed = 6): void {
    const k = 1 - Math.exp(-speed * dt);
    const n = this.now;
    const w = this.want;
    for (const key of ['hip', 'lean', 'twist', 'yaw', 'pitch', 'roll', 'jaw', 'curl'] as const) n[key] += (w[key] - n[key]) * k;
    for (const key of ['lh', 'rh', 'lf', 'rf'] as const) n[key].lerp(w[key], k);
    const breath = Math.sin(t * 2.6);
    this.torso.position.set(0, n.hip, 0);
    this.torso.rotation.set(n.lean + breath * 0.015, n.twist, 0);
    this.torso.scale.set(1 + breath * 0.018, 1, 1 + breath * 0.025);
    this.torso.updateMatrix();
    this.head.position.set(0, 0.385, 0.075).applyMatrix4(this.torso.matrix);
    // It never holds its head quite still.
    this.head.rotation.set(n.pitch + Math.sin(t * 7.3) * 0.006, n.yaw + Math.sin(t * 1.7) * 0.02, n.roll + Math.sin(t * 9.1) * 0.006, 'YXZ');
    this.jaw.rotation.x = n.jaw + breath * 0.012;
    for (const l of this.limbs) {
      const from = (l.arm ? V(l.s * 0.135, 0.28, 0) : V(l.s * 0.065, 0, 0)).applyMatrix4(this.torso.matrix);
      const to = l.arm ? (l.s > 0 ? n.lh : n.rh) : l.s > 0 ? n.lf : n.rf;
      this.reach(from, to, l, l.arm ? V(l.s * 0.9, 0.25, -0.6) : V(l.s * 0.5, 0.2, 1));
      l.end.group.rotation.set(l.arm ? 0.15 : 0, l.s * (l.arm ? -0.12 : 0.3), 0);
      l.end.joints.forEach((j, i) => (j.rotation.x = (l.arm ? n.curl : 0.12) * (i % 3 === 0 ? 0.35 : 0.95) - (i % 3 === 0 ? 0.25 : 0) + Math.sin(t * 3 + i * 1.7) * 0.03));
    }
    if (t > this.nextBlink) this.nextBlink = t + 2 + Math.random() * 5;
    const shut = this.nextBlink - t < 0.14 ? 0.06 : 1;
    [0, 1].forEach((i) => {
      const eye = this.eyes[i]!;
      eye.scale.y = Math.max(0.03, this.open * shut);
      eye.visible = this.open > 0.02;
      (eye.material as THREE.MeshBasicMaterial).color.setScalar(this.shine * (i ? 3.4 : 1.7));
    });
    this.glow.intensity = 0.05 * this.shine * this.open;
  }
}
