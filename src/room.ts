// The living room: walls, window, furniture, tree, presents. Metres, the camera looks towards -z.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let seed = 1987;
const rnd = (): number => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const BACK = -2.2;
const WIN = { x: -0.3, y: 1.5, w: 1.25, h: 1.45 };
export const TREE = new THREE.Vector3(1.38, 0, -1.2);
export const GIFT = new THREE.Vector3(0.52, 0, -0.62);

export interface Room {
  scene: THREE.Scene;
  rocker: THREE.Object3D;
  picture: THREE.Object3D;
  lid: THREE.Group;
  gift: THREE.Group;
  bauble: THREE.Mesh;
  tv: THREE.Group;
  screen: THREE.MeshBasicMaterial;
  tvLight: THREE.PointLight;
  moon: THREE.SpotLight;
  /** The faint light that is everywhere. */
  air: THREE.HemisphereLight;
  torch: THREE.SpotLight;
  /** Accent light of a shot. */
  key: THREE.PointLight;
  hour: THREE.Object3D;
  minute: THREE.Object3D;
  /** Brightness of each of the four strings of lights. */
  strings: [number, number, number, number];
  update(t: number, dt: number): void;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const PAPERS: ((c: CanvasRenderingContext2D) => void)[] = [
  (c) => {
    c.fillStyle = '#7d1119';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#d9c79b';
    for (let i = 0; i < 8; i++) c.fillRect(i * 32, 0, 7, 256);
  },
  (c) => {
    c.fillStyle = '#123c2a';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#d8d2b8';
    c.lineWidth = 2.5;
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 64 + 32;
      const y = Math.floor(i / 4) * 64 + 32;
      for (let a = 0; a < 3; a++) {
        const q = (a * Math.PI) / 3;
        c.beginPath();
        c.moveTo(x - Math.cos(q) * 17, y - Math.sin(q) * 17);
        c.lineTo(x + Math.cos(q) * 17, y + Math.sin(q) * 17);
        c.stroke();
      }
    }
  },
  (c) => {
    c.fillStyle = '#c4b48a';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#8c1a1f';
    for (let i = 0; i < 64; i++) {
      c.beginPath();
      c.arc((i % 8) * 32 + ((i >> 3) % 2) * 16 + 8, (i >> 3) * 32 + 16, 6, 0, 7);
      c.fill();
    }
  },
  (c) => {
    c.fillStyle = '#1b2f55';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#a9b8c9';
    c.lineWidth = 5;
    for (let i = -8; i < 16; i++) {
      c.beginPath();
      c.moveTo(i * 32, 0);
      c.lineTo(i * 32 + 256, 256);
      c.stroke();
    }
  },
];

function present(w: number, h: number, d: number, paper: number, ribbon: number, open = false): { group: THREE.Group; lid: THREE.Group } {
  const map = canvasTexture(256, 256, PAPERS[paper]!);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(w / 0.35, h / 0.35);
  const wrap = new THREE.MeshStandardMaterial({ map, roughness: 0.42 });
  const silk = new THREE.MeshStandardMaterial({ color: ribbon, roughness: 0.3, metalness: 0.15, side: THREE.DoubleSide });
  const group = new THREE.Group();
  const lid = new THREE.Group();
  const box = (bw: number, bh: number, bd: number, y: number, m: THREE.Material, to: THREE.Object3D, z = 0, x = 0): void => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    to.add(b);
  };
  const lh = 0.055;
  const base = h - lh;
  if (open) {
    const t = 0.008;
    for (const s of [-1, 1]) {
      box(w, base, t, base / 2, wrap, group, (s * d) / 2);
      box(t, base, d, base / 2, wrap, group, 0, (s * w) / 2);
      box(0.04, base, t, base / 2, silk, group, s * (d / 2 + 0.002));
    }
    const dark = new THREE.MeshBasicMaterial({ color: 0x020101 });
    box(w - 0.01, 0.01, d - 0.01, 0.01, dark, group);
  } else {
    box(w, base, d, base / 2, wrap, group);
    box(0.035, base, d + 0.004, base / 2, silk, group);
    box(w + 0.004, base, 0.035, base / 2, silk, group);
  }
  // The lid turns about its back edge.
  lid.position.set(0, base, -d / 2);
  box(w + 0.018, lh, d + 0.018, lh / 2, wrap, lid, d / 2);
  box(0.037, lh + 0.004, d + 0.022, lh / 2, silk, lid, d / 2);
  box(w + 0.022, lh + 0.004, 0.037, lh / 2, silk, lid, d / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 5, 16).scale(1, 0.62, 1.9), silk);
    loop.position.set(Math.cos(a) * 0.038, lh + 0.022, d / 2 + Math.sin(a) * 0.038);
    loop.rotation.set(0, -a, 0.35);
    loop.castShadow = true;
    lid.add(loop);
  }
  group.add(lid);
  return { group, lid };
}

function tree(scene: THREE.Scene, strings: number[]): { update(t: number): void; bauble: THREE.Mesh } {
  const at = new THREE.Group();
  at.position.copy(TREE);
  scene.add(at);
  const bark = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 1 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.055, 2.15, 8).translate(0, 1.12, 0), bark);
  trunk.castShadow = true;
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.24, 20).translate(0, 0.12, 0), new THREE.MeshStandardMaterial({ color: 0x5a1512, roughness: 0.55 }));
  pot.castShadow = true;
  at.add(trunk, pot);

  // A sprig: a twig with needles all round it, along +z.
  const sprig = new THREE.BufferGeometry();
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < 46; i++) {
    const z = (i / 46) * 0.15;
    const a = i * 2.4;
    const l = 0.03 * (1 - (i / 46) * 0.45);
    const dx = Math.cos(a) * l;
    const dy = Math.sin(a) * l * 0.75;
    const px = -Math.sin(a) * 0.0017;
    const py = Math.cos(a) * 0.0017;
    pos.push(px, py, z, -px, -py, z, dx, dy, z + 0.02);
    const shade = 0.55 + 0.45 * (i / 46);
    for (let k = 0; k < 3; k++) {
      nor.push(dx / l, 0.5 + dy / l, 0.4);
      const m = shade * (k === 2 ? 1.25 : 0.7);
      col.push(m, m, m);
    }
  }
  sprig.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sprig.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  sprig.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const M: THREE.Matrix4[] = [];
  const tips: THREE.Vector3[] = [];
  const dummy = new THREE.Object3D();
  const twigs: THREE.Matrix4[] = [];
  const height = 2.2;
  for (let y = 0.34; y < height - 0.06; y += 0.034) {
    const f = (y - 0.34) / (height - 0.34);
    const R = 0.86 * (1 - f) ** 0.85 + 0.05;
    const n = Math.max(2, Math.round(3.2 + (1 - f) * 3));
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2;
      const L = R * (0.78 + rnd() * 0.3);
      const droop = 0.3 - f * 0.75;
      const p = (s: number): THREE.Vector3 => new THREE.Vector3(Math.cos(a) * L * s, y + 0.03 - droop * L * s * 0.75 + s * s * L * 0.16, Math.sin(a) * L * s);
      dummy.position.copy(p(0));
      dummy.lookAt(p(0.95));
      dummy.scale.set(1, 1, L);
      dummy.updateMatrix();
      twigs.push(dummy.matrix.clone());
      const step = 0.055 / L;
      for (let s = 0.22; s <= 1; s += step) {
        const c = p(s);
        for (const side of [-1, 1, 0]) {
          if (side === 0 && s < 0.9) continue;
          if (rnd() < 0.12) continue;
          const b = a + side * (0.75 + rnd() * 0.35);
          dummy.position.copy(c);
          dummy.lookAt(c.x + Math.cos(b), c.y - 0.12 - rnd() * 0.3, c.z + Math.sin(b));
          dummy.scale.setScalar(0.75 + rnd() * 0.55);
          dummy.updateMatrix();
          M.push(dummy.matrix.clone());
        }
      }
      if (rnd() < 0.62) tips.push(p(0.9 + rnd() * 0.1));
    }
  }
  const needles = new THREE.InstancedMesh(sprig, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), M.length);
  const c = new THREE.Color();
  M.forEach((m, i) => {
    needles.setMatrixAt(i, m);
    needles.setColorAt(i, c.setRGB(0.1 + rnd() * 0.05, 0.22 + rnd() * 0.1, 0.09 + rnd() * 0.04));
  });
  const wood = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.002, 0.007, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), bark, twigs.length);
  twigs.forEach((m, i) => wood.setMatrixAt(i, m));
  needles.castShadow = true;
  needles.receiveShadow = true;
  at.add(needles, wood);

  // Baubles hang from the tips. One of them can fall.
  const glass = [0x8f0f14, 0xb58a35, 0x20456f, 0x9aa3a8].map((color) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.75, roughness: 0.16, clearcoat: 1, envMapIntensity: 7 }));
  let bauble!: THREE.Mesh;
  tips.slice().sort(() => rnd() - 0.5).slice(0, 46).forEach((p, i) => {
    const r = 0.026 + rnd() * 0.014;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), glass[i % 4]);
    b.position.set(p.x, p.y - r - 0.018, p.z);
    b.castShadow = true;
    at.add(b);
    if (!bauble || p.z - Math.abs(p.x + 0.4) > bauble.position.z - Math.abs(bauble.position.x + 0.4)) bauble = b;
  });

  // Four strings of lights, wound round and round.
  const N = 150;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0105, 10, 8).scale(1, 1.6, 1), new THREE.MeshBasicMaterial(), N);
  const hue = [new THREE.Color(1, 0.1, 0.05), new THREE.Color(1, 0.5, 0.1), new THREE.Color(0.12, 0.85, 0.2), new THREE.Color(0.12, 0.3, 1), new THREE.Color(1, 0.55, 0.12)];
  const wire: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const f = i / N;
    const a = f * Math.PI * 2 * 8.5;
    const y = 0.42 + f * 1.68;
    const r = (0.86 * (1 - f) ** 0.85 + 0.05) * (0.88 + rnd() * 0.12);
    dummy.position.set(Math.cos(a) * r, y - 0.1 * (1 - f) + (rnd() - 0.5) * 0.05, Math.sin(a) * r);
    dummy.rotation.set(rnd() * 2, rnd() * 3, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    wire.push(dummy.position.clone());
  }
  at.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 600, 0.0022, 4), new THREE.MeshStandardMaterial({ color: 0x07140a, roughness: 0.6 })), bulbs);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0).scale(0.75, 1.5, 0.5), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 0.9, roughness: 0.25, envMapIntensity: 5, emissive: 0x402000 }));
  star.position.y = 2.27;
  at.add(star);
  const glows = ([[0xff5a28, 0.45, 0.6, 0.75], [0xffa040, -0.6, 0.95, 0.45], [0x48c060, 0.1, 1.45, 0.6], [0x4c70ff, -0.75, 0.75, 0.55]] as const).map(([col2, x, y, z]) => {
    const l = new THREE.PointLight(col2, 1, 5, 2);
    l.position.set(x, y, z);
    at.add(l);
    return l;
  });
  return {
    bauble,
    update(t) {
      for (let i = 0; i < N; i++) {
        const s = i % 4;
        const on = strings[s]! * (0.75 + 0.25 * Math.sin(t * 1.3 + s * 1.6 + i));
        bulbs.setColorAt(i, c.copy(hue[i % 5]!).multiplyScalar(0.02 + on * 3.2));
      }
      bulbs.instanceColor!.needsUpdate = true;
      glows.forEach((g, i) => (g.intensity = 1.15 * strings[i]! * (0.9 + 0.1 * Math.sin(t * 1.3 + i * 1.6))));
    },
  };
}

export async function buildRoom(progress: (p: number) => void): Promise<Room> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306);
  scene.fog = new THREE.FogExp2(0x05070c, 0.045);
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, n, all) => progress(n / all);
  const tl = new THREE.TextureLoader(manager);
  const gl = new GLTFLoader(manager);
  const tex = (name: string, rx: number, ry: number, colour = false): THREE.Texture => {
    const t = tl.load(`./tex/${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const surface = (name: string, rx: number, ry: number, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ map: tex(`${name}_Diffuse`, rx, ry, true), normalMap: tex(`${name}_nor_gl`, rx, ry), roughness: 0.85, ...o });
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    scene.add(b);
    return b;
  };

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), surface('wood_floor_worn', 4, 4, { roughnessMap: tex('wood_floor_worn_Rough', 4, 4), roughness: 0.75, color: 0xb59a86 }));
  floor.receiveShadow = true;
  scene.add(floor);

  // Back wall with a hole for the window: paper above, panels below.
  const paperMap = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#5b4a35';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#54422e' : '#62503a';
      c.fillRect(i * 128, 0, 128, 512);
    }
    c.strokeStyle = 'rgba(150,110,62,.75)';
    c.fillStyle = 'rgba(122,46,34,.7)';
    c.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const x = (i % 4) * 128 + 64;
      const y = Math.floor(i / 4) * 256 + ((i % 2) * 128 + 64);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283;
        c.beginPath();
        c.ellipse(x + Math.cos(a) * 19, y + Math.sin(a) * 19, 14, 7, a, 0, 7);
        c.fill();
      }
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(x, y + 30);
        c.bezierCurveTo(x + s * 55, y + 55, x + s * 50, y + 105, x, y + 128);
        c.stroke();
      }
    }
  });
  const wallShape = (w: number, h: number, hole: boolean): THREE.ShapeGeometry => {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
    if (hole) {
      const l = WIN.x - WIN.w / 2;
      const r = WIN.x + WIN.w / 2;
      const b = WIN.y - WIN.h / 2;
      const t = WIN.y + WIN.h / 2;
      s.holes.push(new THREE.Path([new THREE.Vector2(l, b), new THREE.Vector2(l, t), new THREE.Vector2(r, t), new THREE.Vector2(r, b)]));
    }
    return new THREE.ShapeGeometry(s);
  };
  paperMap.wrapS = paperMap.wrapT = THREE.RepeatWrapping;
  paperMap.repeat.set(1.15, 1.15);
  const nm = tex('decrepit_wallpaper_nor_gl', 0.6, 0.6);
  const grime = tex('decrepit_wallpaper_Diffuse', 0.6, 0.6, true);
  const paper = new THREE.MeshStandardMaterial({ map: paperMap, normalMap: nm, bumpMap: grime, bumpScale: 0.6, roughness: 0.9, side: THREE.DoubleSide });
  const back = new THREE.Mesh(wallShape(7, 2.8, true), paper);
  back.position.z = BACK;
  back.receiveShadow = back.castShadow = true;
  scene.add(back);
  // The outside of the wall, so that no moonlight creeps in along the mouldings.
  const outer = new THREE.Mesh(wallShape(9, 3.4, true), new THREE.MeshBasicMaterial({ color: 0x020203, side: THREE.DoubleSide }));
  outer.position.z = BACK - 0.16;
  outer.castShadow = true;
  scene.add(outer);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wallShape(8, 2.8, false), paper);
    w.position.set(s * 3.1, 0, 1.5);
    w.rotation.y = (-s * Math.PI) / 2;
    w.receiveShadow = true;
    scene.add(w);
  }
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 1 }));
  ceiling.position.y = 2.8;
  scene.add(ceiling);
  const panel = surface('dark_paneled_wood', 1, 1, { roughness: 0.55 });
  const oak = new THREE.MeshStandardMaterial({ color: 0x2c1a10, roughness: 0.5 });
  const wains = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.72), surface('dark_paneled_wood', 5, 0.5, { roughness: 0.5 }));
  wains.position.set(0, 0.36, BACK + 0.012);
  wains.receiveShadow = true;
  scene.add(wains);
  panel.dispose();
  slab(7, 0.05, 0.05, 0, 0.735, BACK + 0.03, oak);
  slab(7, 0.13, 0.035, 0, 0.065, BACK + 0.03, oak);
  slab(7, 0.09, 0.07, 0, 2.755, BACK + 0.04, oak);

  // Window: frame, bars, sill, frosted glass, curtains.
  const white = new THREE.MeshStandardMaterial({ color: 0x8d8672, roughness: 0.6 });
  for (const s of [-1, 1]) {
    slab(0.09, WIN.h + 0.18, 0.1, WIN.x + s * (WIN.w / 2 + 0.03), WIN.y, BACK + 0.02, white);
    slab(WIN.w + 0.24, 0.09, 0.1, WIN.x, WIN.y + s * (WIN.h / 2 + 0.03), BACK + 0.02, white);
  }
  slab(WIN.w + 0.34, 0.04, 0.2, WIN.x, WIN.y - WIN.h / 2 - 0.02, BACK + 0.08, white);
  slab(0.05, WIN.h, 0.05, WIN.x, WIN.y, BACK, white);
  for (const y of [-0.24, 0.24]) slab(WIN.w, 0.032, 0.04, WIN.x, WIN.y + y, BACK, white);
  const rime = canvasTexture(512, 512, (c) => {
    const g = c.createRadialGradient(256, 235, 90, 256, 256, 350);
    g.addColorStop(0, 'rgba(190,215,235,0)');
    g.addColorStop(1, 'rgba(200,222,240,.85)');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.lineWidth = 1;
    for (let i = 0; i < 1500; i++) {
      const a = rnd() * 6.283;
      const d = 190 + rnd() * 180;
      const x = 256 + Math.cos(a) * d;
      const y = 256 + Math.sin(a) * d;
      c.strokeStyle = `rgba(235,245,255,${0.1 + rnd() * 0.3})`;
      c.beginPath();
      c.moveTo(x, y);
      const b = a + Math.PI + (rnd() - 0.5) * 1.6;
      c.lineTo(x + Math.cos(b) * 26, y + Math.sin(b) * 26);
      c.stroke();
    }
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), new THREE.MeshBasicMaterial({ map: rime, transparent: true, opacity: 0.32, depthWrite: false, color: 0x8fb4d8 }));
  pane.position.set(WIN.x, WIN.y, BACK - 0.012);
  scene.add(pane);
  // Night outside: a sky, dark firs, and snow lit by the moon.
  const night = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 5),
    new THREE.MeshBasicMaterial({
      fog: false,
      map: canvasTexture(1024, 568, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 568);
        g.addColorStop(0, '#0d1c33');
        g.addColorStop(0.62, '#3d5f86');
        g.addColorStop(1, '#7ea0bf');
        c.fillStyle = g;
        c.fillRect(0, 0, 1024, 568);
        for (let row = 0; row < 2; row++) {
          c.fillStyle = row ? '#070d16' : '#1b2f47';
          for (let i = 0; i < 34; i++) {
            const x = rnd() * 1024;
            const h = (row ? 170 : 120) + rnd() * 150;
            const y = 400 + row * 22;
            for (let k = 0; k < 7; k++) {
              c.beginPath();
              c.moveTo(x, y - h + (k * h) / 9);
              c.lineTo(x - (k + 1.6) * h * 0.034, y - h + ((k + 2.4) * h) / 9);
              c.lineTo(x + (k + 1.6) * h * 0.034, y - h + ((k + 2.4) * h) / 9);
              c.fill();
            }
          }
        }
        c.fillStyle = '#6d8dab';
        c.fillRect(0, 418, 1024, 150);
      }),
    }),
  );
  night.position.set(WIN.x, 1.9, -6);
  scene.add(night);
  const flakes = 900;
  const fp = new Float32Array(flakes * 3);
  for (let i = 0; i < flakes; i++) {
    fp[i * 3] = WIN.x + (rnd() - 0.5) * 5;
    fp[i * 3 + 1] = rnd() * 3.6;
    fp[i * 3 + 2] = BACK - 0.25 - rnd() * 3;
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const dot = canvasTexture(32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
  });
  const snow = new THREE.Points(fg, new THREE.PointsMaterial({ map: dot, size: 0.045, transparent: true, depthWrite: false, color: 0xcfe0f2, fog: false }));
  snow.frustumCulled = false;
  scene.add(snow);

  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x4a0d10, roughness: 0.95, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x8a2a24), side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.5, 1.95, 70, 14);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 0.5 + 0.5;
      const v = p.getY(i) / 1.95 + 0.5;
      const pinch = 1 - 0.42 * Math.exp(-(((v - 0.42) / 0.13) ** 2));
      p.setX(i, s * (0.5 * (u * pinch) - 0.02));
      p.setZ(i, Math.sin(u * 40 + Math.sin(v * 5) * 0.6) * 0.03 * pinch + 0.02);
    }
    g.computeVertexNormals();
    const cur = new THREE.Mesh(g, velvet);
    cur.position.set(WIN.x + s * 0.53, 1.5, BACK + 0.225);
    cur.castShadow = cur.receiveShadow = true;
    scene.add(cur);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.2, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b4a1c, metalness: 0.8, roughness: 0.35 }));
  rod.position.set(WIN.x, 2.44, BACK + 0.15);
  scene.add(rod);

  // A round rug.
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      roughness: 1,
      map: canvasTexture(512, 512, (c) => {
        const cols = ['#4d1414', '#1c2b26', '#8a7146', '#3b1010', '#6b2a1c', '#15211e', '#8a7146', '#4d1414'];
        for (let i = 0; i < 26; i++) {
          c.fillStyle = cols[i % cols.length]!;
          c.beginPath();
          c.arc(256, 256, 256 - i * 10, 0, 7);
          c.fill();
        }
        for (let i = 0; i < 9000; i++) {
          c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,230,190'},.13)`;
          c.fillRect(rnd() * 512, rnd() * 512, 3, 2);
        }
      }),
    }),
  );
  rug.position.set(-0.25, 0.006, 0.35);
  rug.receiveShadow = true;
  scene.add(rug);

  // Furniture.
  const model = async (name: string, x: number, y: number, z: number, turn: number, scale = 1): Promise<THREE.Object3D> => {
    const g = (await gl.loadAsync(`./models/${name}/${name}.gltf`)).scene;
    g.position.set(x, y, z);
    g.rotation.y = turn;
    g.scale.setScalar(scale);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    scene.add(g);
    return g;
  };
  const [set, , , rocker, picture, clock] = await Promise.all([
    model('Television_01', 0, 0, 0, 0, 1.3),
    model('side_table_01', -1.42, 0, -0.35, 0.42, 1.12),
    model('ArmChair_01', 1.2, 0, 1.0, -2.35, 1),
    model('Rockingchair_01', -0.38, -0.1, -1.3, 0.35, 1),
    model('fancy_picture_frame_01', -1.5, 1.72, BACK + 0.02, 0, 1),
    model('vintage_grandfather_clock_01', -2.3, 0, BACK + 0.24, 0.12, 1),
  ]);
  const tv = new THREE.Group();
  tv.position.set(-1.42, 0.615, -0.35);
  tv.rotation.y = 0.42;
  tv.add(set);
  scene.add(tv);
  const screen = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sg = new THREE.PlaneGeometry(0.475, 0.365, 24, 18);
  const sp = sg.getAttribute('position');
  for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.016 * (1 - (sp.getX(i) / 0.24) ** 2) * (1 - (sp.getY(i) / 0.185) ** 2));
  const glass = new THREE.Mesh(sg, screen);
  glass.name = 'glass';
  glass.position.set(-0.085, 0.33, 0.262);
  tv.add(glass);
  // A blank plate over the maker's name.
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.042, 0.006), new THREE.MeshStandardMaterial({ color: 0x14100d, roughness: 0.4, metalness: 0.4 }));
  plate.position.set(0.268, 0.545, 0.272);
  tv.add(plate);
  const tvLight = new THREE.PointLight(0x9fc2ff, 1, 4.5, 2);
  tvLight.position.set(-0.08, 0.33, 0.55);
  tv.add(tvLight);

  // Presents. The first one is not packed tight.
  const { group: gift, lid } = present(0.42, 0.34, 0.38, 0, 0xc9a24a, true);
  gift.position.copy(GIFT);
  gift.rotation.y = 0.3;
  scene.add(gift);
  ([
    [0.3, 0.2, 0.26, 1, 0xa3151b, 0.98, 0, -0.42, -0.2],
    [0.24, 0.13, 0.2, 2, 0x1f5a38, 0.98, 0.2, -0.44, 0.35],
    [0.34, 0.26, 0.24, 3, 0xd0c8b0, 1.45, 0, -0.3, 0.5],
    [0.5, 0.12, 0.3, 2, 0x8c1a1f, 0.62, 0, -1.25, 0.1],
  ] as const).forEach(([w, h, d, p, r, x, y, z, a]) => {
    const g = present(w, h, d, p, r).group;
    g.position.set(x, y, z);
    g.rotation.y = a;
    scene.add(g);
  });

  const strings: [number, number, number, number] = [1, 1, 1, 1];
  const fir = tree(scene, strings);

  // Dust in the air.
  const dust = 260;
  const dp = new Float32Array(dust * 3);
  for (let i = 0; i < dust * 3; i += 3) {
    dp[i] = (rnd() - 0.5) * 5;
    dp[i + 1] = rnd() * 2.6;
    dp[i + 2] = (rnd() - 0.5) * 5 + 0.6;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const motes = new THREE.Points(dg, new THREE.PointsMaterial({ map: dot, size: 0.012, transparent: true, opacity: 0.22, depthWrite: false, color: 0xb9c8dd }));
  scene.add(motes);

  // Moonlight through the panes, with a soft shaft of it hanging in the room.
  const moon = new THREE.SpotLight(0x86aef0, 95, 14, 0.4, 0.3, 1.4);
  moon.position.set(-2.1, 4.3, -6.2);
  moon.target.position.set(0.05, 0.3, -0.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.near = 2;
  moon.shadow.bias = -0.0006;
  moon.shadow.radius = 3;
  scene.add(moon, moon.target);
  const shaftMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.05,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: 0x7ea4e0,
    map: canvasTexture(64, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, '#000');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 256);
      c.fillStyle = '#000';
      c.fillRect(30, 0, 4, 256);
      const e = c.createLinearGradient(0, 0, 64, 0);
      e.addColorStop(0, '#000');
      e.addColorStop(0.2, 'rgba(0,0,0,0)');
      e.addColorStop(0.8, 'rgba(0,0,0,0)');
      e.addColorStop(1, '#000');
      c.fillStyle = e;
      c.fillRect(0, 0, 64, 256);
    }),
  });
  const dir = moon.target.position.clone().sub(moon.position).normalize().multiplyScalar(2.6);
  for (let k = 0; k < 7; k++) {
    const y = WIN.y - WIN.h / 2 + ((k + 0.5) / 7) * WIN.h;
    const l = WIN.x - WIN.w / 2;
    const r = WIN.x + WIN.w / 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([l, y, BACK, r, y, BACK, l + dir.x, y + dir.y, BACK + dir.z, r + dir.x, y + dir.y, BACK + dir.z], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    scene.add(new THREE.Mesh(g, shaftMat));
  }
  const air = new THREE.HemisphereLight(0x7d8fb0, 0x3a2416, 0.42);
  scene.add(air);

  const torch = new THREE.SpotLight(0xffe2b0, 0, 12, 0.2, 0.75, 1.3);
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 0.3;
  torch.shadow.bias = -0.0008;
  scene.add(torch, torch.target);
  const key = new THREE.PointLight(0xffffff, 0, 6, 2);
  scene.add(key);

  // The glass over the dial comes out as solid metal without this.
  clock.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m?.name.endsWith('_glass')) return;
    Object.assign(m, { metalness: 0, metalnessMap: null, roughness: 0.1, roughnessMap: null, map: null, opacity: 0.06, transparent: true, depthWrite: false });
    m.needsUpdate = true;
    o.castShadow = false;
  });
  const hour = clock.getObjectByName('vintage_grandfather_clock_01_HourHand')!;
  const minute = clock.getObjectByName('vintage_grandfather_clock_01_MinuteHand')!;
  return {
    scene, rocker, picture, lid, gift, bauble: fir.bauble, tv, screen, tvLight, moon, air, torch, key, hour, minute, strings,
    update(t, dt) {
      fir.update(t);
      for (let i = 0; i < flakes; i++) {
        const y = fp[i * 3 + 1]! - dt * (0.45 + (i % 7) * 0.06);
        fp[i * 3 + 1] = y < 0 ? 3.6 : y;
        const x = fp[i * 3]! + dt * (0.25 + Math.sin(t * 0.7 + i) * 0.22);
        fp[i * 3] = x > WIN.x + 2.5 ? x - 5 : x;
      }
      fg.getAttribute('position').needsUpdate = true;
      for (let i = 0; i < dust; i++) dp[i * 3 + 1]! += Math.sin(t * 0.3 + i) * dt * 0.012;
      dg.getAttribute('position').needsUpdate = true;
    },
  };
}
