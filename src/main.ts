import '@fontsource/marcellus/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Film } from './film';
import { buildRoom, GIFT } from './room';
import { Sound } from './sound';
import { Thing, type Pose } from './thing';
import { Tv, type Mode } from './tv';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');
app.innerHTML = `
<canvas id="film"></canvas>
<h1 class="title show">IT KNOWS</h1>
<p class="line show">Don’t fall asleep.</p>
<button type="button" class="sound" aria-label="Sound"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path class="waves" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>`;
const canvas = app.querySelector<HTMLCanvasElement>('#film')!;
const title = app.querySelector<HTMLElement>('.title')!;
const line = app.querySelector<HTMLElement>('.line')!;
const soundKey = app.querySelector<HTMLButtonElement>('.sound')!;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** 0 before a, 1 after b. */
const ramp = (x: number, a: number, b: number): number => ease((x - a) / (b - a));

// ---------- what it knows ----------

const tv = new Tv();
const KEY = 'it-knows';
try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { nights?: number; seen?: number; day?: string };
  const today = new Date().toDateString();
  tv.lastSeen = old.seen ?? 0;
  tv.night = old.day === today ? (old.nights ?? 1) : (old.nights ?? 0) + 1;
  const save = (): void => localStorage.setItem(KEY, JSON.stringify({ nights: tv.night, seen: Date.now(), day: today }));
  save();
  addEventListener('pagehide', save);
  addEventListener('visibilitychange', save);
} catch {
  // Private window: every night is the first.
}
tv.place = (Intl.DateTimeFormat().resolvedOptions().timeZone ?? '').split('/').pop()!.replaceAll('_', ' ').toUpperCase();
type Battery = { level: number };
void (navigator as { getBattery?: () => Promise<Battery> }).getBattery?.().then((b) => (tv.battery = `BATTERY ${Math.round(b.level * 100)}%`), () => {});

// ---------- the set ----------

const camera = new THREE.PerspectiveCamera(38, 1.6, 0.05, 40);
const room = await buildRoom(() => {});
const { scene } = room;
const film = new Film(canvas, scene, camera);
const pmrem = new THREE.PMREMGenerator(film.renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.035;
const it = new Thing();
scene.add(it.root);
it.root.visible = false;
room.screen.map = tv.texture;
room.screen.color.setScalar(1.5);
const sound = new Sound();

const fit = (): void => film.resize(app.clientWidth, app.clientHeight);
fit();
addEventListener('resize', fit);

// ---------- shots ----------

interface Shot {
  secs: number;
  from: THREE.Vector3;
  to?: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  /** Accent light: colour, strength, place. */
  key?: [number, number, THREE.Vector3];
  /** Where it stands and how, once, at the cut. */
  begin?: () => void;
  run?: (s: number, dt: number) => void;
  /** Strings of lights left on. */
  lights: number;
}

const WIDE = V(0.3, 1.18, 3.55);
const WIDE_LOOK = V(-0.08, 0.98, -1);
const place = (x: number, y: number, z: number, turn: number, p: Partial<Pose>): void => {
  it.root.position.set(x, y, z);
  it.root.rotation.set(0, turn, 0);
  it.root.visible = true;
  it.open = 1;
  it.shine = 1;
  it.snap(p);
};
let rock = 0;
let lidUp = 0;
let snowTv = 0;
let snowFilm = 0;
let black = 0;
const once = new Set<string>();
/** True the first time in a shot that `s` has passed `at`. */
const cue = (s: number, at: number, name = String(at)): boolean => {
  if (s < at || once.has(name)) return false;
  once.add(name);
  return true;
};

const SHOTS: Shot[] = [
  // The television has noticed.
  {
    secs: 4.5, from: V(-0.62, 0.98, 0.95), to: V(-0.82, 1.0, 0.6), look: V(-1.42, 1.02, -0.2), fov: 34, lights: 4,
    begin: () => (it.root.visible = false),
  },
  // The lights go out, one string after another.
  {
    secs: 7, from: V(0.3, 1.18, 3.5), to: V(0.3, 1.15, 2.9), look: WIDE_LOOK, fov: 38, lights: 4,
    begin: () => (it.root.visible = false),
    run: (s) => {
      for (let i = 0; i < 4; i++) if (cue(s, 1.2 + i * 1.25)) sound.click();
      room.strings.forEach((_, i) => (room.strings[i] = s < 1.2 + i * 1.25 ? 1 : Math.max(0, 0.5 - (s - 1.2 - i * 1.25) * 3)));
    },
  },
  // At the window.
  {
    secs: 9, from: V(-0.2, 1.32, 0.2), to: V(-0.42, 1.42, -0.95), look: V(-0.6, 1.5, -2.3), fov: 34, lights: 0,
    key: [0x9fc4ff, 0.3, V(-1.0, 1.9, -2.5)],
    begin: () => place(-0.62, 0.2, -2.78, 0.1, { lean: 0.25, pitch: 0, lh: V(0.2, 0.72, 0.34), rh: V(-0.2, 0.3, 0.3), curl: 0.1 }),
    run: (s) => {
      it.root.position.y = 0.2 + 0.6 * ramp(s, 1.4, 5);
      it.want.lh.y = 0.72 - 0.02 * Math.sin(s);
      it.want.rh.y = s > 3.6 ? 0.66 : 0.3;
      it.want.roll = 0.32 * ramp(s, 5.6, 7);
      if (cue(s, 3.7)) sound.click();
      if (cue(s, 6)) sound.creak();
    },
  },
  // Two of the lights on the tree are not lights.
  {
    secs: 9, from: V(0.72, 1.28, 0.95), to: V(0.92, 1.24, 0.32), look: V(1.18, 1.17, -0.8), fov: 32, lights: 0.02,
    key: [0xffb070, 0.5, V(0.6, 1.6, 0.1)],
    begin: () => {
      place(1.2, 0.5, -1.4, -0.25, { lean: 0.35, lh: V(0.12, 0.3, 0.2), rh: V(-0.12, 0.3, 0.2) });
      it.open = 0;
    },
    run: (s) => {
      it.open = ramp(s, 1.8, 2.3);
      room.key.intensity = 0.4 * ramp(s, 4.4, 6.8);
      it.root.position.z = -1.4 + 0.5 * ramp(s, 4.2, 6.5);
      if (s > 4.6) it.want.lh.set(0.24, 0.5, 0.34);
      if (s > 5.3) it.want.rh.set(-0.24, 0.5, 0.34);
      it.want.yaw = -0.12 * ramp(s, 3, 4);
      it.want.jaw = 0.08 + 0.3 * ramp(s, 6.6, 7.4);
      if (cue(s, 4.3)) sound.skitter(5);
      if (cue(s, 6.6)) sound.growl();
    },
  },
  // Something has unwrapped itself.
  {
    secs: 8.5, from: V(0.02, 0.5, 0.95), to: V(0.12, 0.46, 0.55), look: V(0.5, 0.36, -0.6), fov: 34, lights: 0.05,
    key: [0xff9a5a, 0.35, V(0.0, 0.9, 0.0)],
    begin: () => place(GIFT.x, -0.62, GIFT.z - 0.07, -0.25, { lean: 0.15, lh: V(0.15, 0.4, 0.12), rh: V(-0.15, 0.4, 0.12), lf: V(0.05, 0.02, -0.14), rf: V(-0.05, 0.02, -0.14), curl: 0.8 }),
    run: (s) => {
      if (s < 1.6) room.gift.rotation.z = Math.sin(s * 40) * 0.012 * (s % 0.8 < 0.3 ? 1 : 0);
      if (cue(s, 0.1)) sound.click();
      if (cue(s, 0.9)) sound.click();
      if (cue(s, 2)) sound.creak();
      lidUp = 0.42 * ramp(s, 2, 3.6) + 1.3 * ramp(s, 5.2, 5.7);
      const y = -0.62 + 0.25 * ramp(s, 2, 3.8) + 0.18 * ramp(s, 5.2, 5.9);
      it.root.position.y = y;
      const grip = 0.33 - y;
      it.want.lh.set(0.17, grip, 0.28);
      it.want.rh.set(-0.17, grip, 0.28);
      it.want.yaw = -0.35 + 0.3 * ramp(s, 4, 4.6);
      if (cue(s, 5.2, 'x')) sound.skitter(4);
    },
  },
  // Its favourite chair.
  {
    secs: 9, from: V(-0.95, 0.95, 0.75), to: V(-0.78, 0.92, 0.3), look: V(-0.36, 0.78, -1.3), fov: 36, lights: 0,
    key: [0x86b0ff, 0.5, V(-1.1, 1.5, -0.7)],
    begin: () => place(-0.38, 0.33, -1.3, 0.35, { hip: 0.12, lean: 0.12, yaw: 0.75, lh: V(0.3, 0.27, 0.22), rh: V(-0.3, 0.27, 0.22), lf: V(0.09, 0.02, 0.32), rf: V(-0.09, 0.02, 0.32), curl: 0.7 }),
    run: (s) => {
      // It stops rocking, and only then looks at you.
      const amp = 0.15 * (1 - ramp(s, 4, 5));
      rock = Math.sin(s * 2.5) * amp;
      if (s < 4.6 && cue(s, Math.floor(s / 1.256) * 1.256 + 0.3, `r${Math.floor(s / 1.256)}`)) sound.creak();
      it.want.yaw = 0.75 - 1.3 * ramp(s, 5.4, 6.1);
      it.want.pitch = 0.1 * ramp(s, 6, 7);
    },
  },
  // Behind the armchair, a step away.
  {
    secs: 8.5, from: V(2.62, 1.34, 2.42), to: V(2.42, 1.3, 2.2), look: V(1.4, 1.12, 1.2), fov: 36, lights: 0,
    key: [0xffc48a, 0.4, V(2.5, 1.9, 1.3)],
    begin: () => {
      place(1.27, 0.0, 1.06, 0.79, { lean: 0.3, lh: V(0.2, 0.5, 0.33), rh: V(-0.2, 0.5, 0.33), curl: 0.95 });
    },
    run: (s) => {
      const y = 0.02 + 0.56 * ramp(s, 2.6, 5.6);
      it.root.position.y = y;
      const up = 1.09 - y;
      it.want.lh.set(0.2, s > 1.5 ? up : up - 0.4, 0.33);
      it.want.rh.set(-0.2, s > 0.7 ? up : up - 0.4, 0.33);
      it.want.pitch = 0.18;
      it.want.jaw = 0.08 + 0.25 * ramp(s, 6.4, 7);
      it.want.roll = -0.2 * ramp(s, 6, 7);
      if (cue(s, 0.7)) sound.click();
      if (cue(s, 1.5)) sound.click();
      if (cue(s, 6.4)) sound.growl();
    },
  },
  // Across the floor.
  {
    secs: 7.5, from: V(0.25, 0.32, 3.1), to: V(0.18, 0.4, 3.0), look: V(-0.12, 0.42, 0), fov: 36, lights: 0,
    key: [0x7fa8ff, 0.8, V(-1.0, 1.4, -0.6)],
    begin: () => place(-0.35, 0, -0.55, 0.12, { lean: 1.15, hip: 0.3, pitch: -0.15 }),
    run: (s) => {
      // It comes in runs, and stops to look.
      const go = 0.7 * ramp(s, 0.8, 1.7) + 0.75 * ramp(s, 3, 3.8) + 0.85 * ramp(s, 5.4, 6.3);
      it.root.position.set(-0.35 + go * 0.15, 0, -0.55 + go);
      const w = go * 17;
      const foot = (o: number, x: number, z: number): THREE.Vector3 => V(x, 0.03 + Math.max(0, Math.sin(w + o)) * 0.09, z + Math.cos(w + o) * 0.1);
      it.want.lh.copy(foot(0, 0.2, 0.36));
      it.want.rh.copy(foot(3.14, -0.2, 0.36));
      it.want.lf.copy(foot(3.14, 0.13, -0.05));
      it.want.rf.copy(foot(0, -0.13, -0.05));
      it.want.roll = s > 2 && s < 3 ? 0.4 : s > 4.2 && s < 5.3 ? -0.45 : 0;
      for (const [a, n] of [[0.8, 9], [3, 8], [5.4, 9]] as const) if (cue(s, a)) sound.skitter(n);
      if (cue(s, 6.6)) (it.want.jaw = 0.5), sound.growl();
    },
  },
  // Nothing there. Then you.
  {
    secs: 10.5, from: WIDE.clone(), to: V(0.28, 1.16, 3.4), look: WIDE_LOOK, fov: 38, lights: 0,
    key: [0xffa878, 0, V(0.75, 1.5, 3.2)],
    begin: () => {
      place(0.22, -0.4, 2.55, 0.1, { lean: 0.3, pitch: -0.05, lh: V(0.25, 0.2, 0.3), rh: V(-0.25, 0.2, 0.3), curl: 0.3 });
      it.root.visible = false;
    },
    run: (s) => {
      if (s > 3) it.root.visible = true;
      it.root.position.y = -0.42 + 0.93 * ramp(s, 3.4, 6.2);
      room.key.intensity = 0.3 * ramp(s, 4, 6);
      it.want.roll = 0.3 * ramp(s, 6.6, 7.4) * (1 - ramp(s, 8, 8.2));
      if (cue(s, 7)) sound.growl();
      if (s > 8.4) {
        it.want.jaw = 0.95;
        it.want.pitch = 0;
        it.want.lh.set(0.3, 0.75, 0.42);
        it.want.rh.set(-0.3, 0.75, 0.42);
        it.root.position.z = 2.55 + 0.2 * ramp(s, 8.45, 8.75);
        it.root.position.y = 0.51 + 0.05 * ramp(s, 8.45, 8.75);
        if (cue(s, 8.4)) sound.scream();
      }
      snowFilm = s > 9 && s < 9.35 ? 0.85 : 0;
      if (s >= 9.35) black = 1;
    },
  },
];

// ---------- you ----------

/** Seconds without a movement before it takes you for asleep. */
const DROWSY = 6;
let mode: Mode = 'awake';
let idle = 0;
let shot = -1;
let shotTime = 0;
/** The next shot it will play when you nod off. The first two always come first. */
let progress = 2;
let nod = 0;
let opening = 0;
let sinceWake = 99;
let torchOn = 0;
const aim = new THREE.Vector2(0.1, 0.05);
const beam = aim.clone();
let px = -1;
let py = -1;

tv.note('awake');

const setMode = (m: Mode): void => {
  if (m === mode) return;
  mode = m;
  tv.note(m);
};
const cut = (n: number): void => {
  shot = n;
  shotTime = 0;
  once.clear();
  snowFilm = 0;
  black = 0;
  rock = 0;
  lidUp = 0;
  room.gift.rotation.z = 0;
  SHOTS[n]?.begin?.();
};
/** The shots near the camera happen partly outside the wide view. Found out there, it stands a little further back. */
function caught(n: number): void {
  if (n === 6) VISITS[4]!.begin();
  else if (n === 7) place(-0.3, 0, Math.min(0.1, it.root.position.z), 0.12, { lean: 0.95, hip: 0.3, pitch: -0.1, roll: 0.35 });
}
function stir(): void {
  idle = 0;
  if (nod > 0 && mode === 'awake') nod = 0;
  if (mode !== 'asleep') return;
  // Awake: back to the wide shot. For a moment it is still where it was.
  progress = Math.max(2, shot);
  setMode('awake');
  shot = -1;
  sinceWake = 0;
  nod = 0;
  snowFilm = 0;
  black = 0;
  lidUp = Math.min(lidUp, 0.4);
  sound.wake();
  caught(progress);
  snowTv = 1;
  if (progress === SHOTS.length - 1) it.root.visible = false;
}
app.addEventListener('pointermove', (e) => {
  aim.set((e.clientX / app.clientWidth) * 2 - 1, 1 - (e.clientY / app.clientHeight) * 2);
  if (Math.hypot(e.clientX - px, e.clientY - py) < 3) return;
  px = e.clientX;
  py = e.clientY;
  if (opening > 7) torchOn = 1;
  stir();
});
app.addEventListener('pointerdown', (e) => {
  aim.set((e.clientX / app.clientWidth) * 2 - 1, 1 - (e.clientY / app.clientHeight) * 2);
  if (opening > 7) torchOn = 1;
  if (!(e.target as Element).closest('.sound') && !muted) listen(true);
  stir();
});
addEventListener('keydown', () => {
  if (!muted) listen(true);
  stir();
});
let muted = false;
const listen = (on: boolean): void => {
  if (on === sound.on) return;
  if (on) sound.start();
  else sound.stop();
  soundKey.classList.toggle('on', on);
};
soundKey.addEventListener('click', () => {
  muted = sound.on;
  listen(!sound.on);
});

const name = document.title;
let left = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    left = Date.now();
    setMode('away');
    document.title = 'It sees you left';
    if (sound.on) sound.stop();
    return;
  }
  document.title = name;
  if (!muted && soundKey.classList.contains('on')) sound.start();
  // It uses the time.
  const away = (Date.now() - left) / 1000;
  if (opening > 7) {
    shot = -1;
    nod = 0;
    snowFilm = black = 0;
    progress = Math.min(SHOTS.length - 2, progress + Math.floor(away / 8));
    if (away > 4) {
      SHOTS[progress]!.begin?.();
      SHOTS[progress]!.run?.(SHOTS[progress]!.secs - 1.5, 0.016);
      it.snap({ ...it.want });
      caught(progress);
      sinceWake = 0;
      snowTv = 1;
    }
  }
  setMode('awake');
  idle = 0;
});

// ---------- small things that happen while you watch ----------

interface Visit {
  at: THREE.Vector3;
  begin: () => void;
  secs: number;
}
const VISITS: Visit[] = [
  { at: V(-0.36, 1.45, -2.4), secs: 7, begin: () => place(-0.36, 0.78, -2.78, 0.1, { lean: 0.25, lh: V(0.27, 0.66, 0.34), rh: V(-0.27, 0.6, 0.34), curl: 0.1 }) },
  { at: V(1.2, 1.15, -0.8), secs: 7, begin: () => place(1.2, 0.5, -1.05, -0.25, { lean: 0.35 }) },
  { at: V(-0.38, 0.7, -1.6), secs: 6, begin: () => place(-0.12, 0, -1.72, 0.1, { lean: 0.5 }) },
  { at: V(-2.05, 0.6, -1.2), secs: 6, begin: () => place(-2.05, 0, -1.25, 0.5, { lean: 0.6 }) },
  { at: V(0.98, 0.95, 0.75), secs: 6, begin: () => place(0.98, 0.24, 0.6, 0.1, { lean: 0.5, lh: V(0.2, 0.4, 0.3), rh: V(-0.2, 0.4, 0.3) }) },
];
let visit: Visit | null = null;
let visitTime = 0;
let nextVisit = 9;
let nextTrick = 5;
let rocking = 0;
let bump = 0;
let tilt = 0;
let fall = -1;
const baubleHome = room.bauble.position.clone();
const ray = new THREE.Raycaster();
const look = WIDE_LOOK.clone();
const pointAt = V(0, 1, 0);

const onScreen = (p: THREE.Vector3): THREE.Vector2 => {
  const q = p.clone().project(camera);
  return new THREE.Vector2((q.x - beam.x) * camera.aspect, q.y - beam.y);
};

function awake(dt: number, t: number): void {
  if (sinceWake < 1.5) return;
  if (it.root.visible && !visit) {
    it.root.visible = false;
    lidUp = 0;
    sound.skitter();
  }
  if (visit) {
    visitTime += dt;
    it.open = ramp(visitTime, 0, 0.5);
    // It does not like the light.
    if (visitTime > visit.secs || (visitTime > 0.7 && torchOn > 0.5 && onScreen(visit.at).length() < 0.24)) {
      it.root.visible = false;
      visit = null;
      nextVisit = t + 6 + Math.random() * 9;
      sound.skitter();
    }
  } else if (t > nextVisit) {
    // Never where you are looking.
    const free = VISITS.filter((v) => onScreen(v.at).length() > 0.5);
    visit = free[Math.floor(Math.random() * free.length)] ?? null;
    visitTime = 0;
    nextVisit = t + 3;
    visit?.begin();
  }
  if (t > nextTrick) {
    nextTrick = t + 5 + Math.random() * 7;
    const k = Math.floor(Math.random() * 5);
    if (k === 0) (rocking = 1), sound.creak();
    else if (k === 1) (bump = 1), sound.click();
    else if (k === 2) (tilt = tilt ? 0 : 0.16), sound.creak();
    else if (k === 3 && fall < 0) (fall = 0), sound.clink();
    else snowTv = 1;
  }
}

// ---------- the loop ----------

let time = 0;
let last = performance.now();
let slow = 0;
let wasMoving = true;
room.moon.shadow.autoUpdate = room.torch.shadow.autoUpdate = false;
const from = V(0, 0, 0);

function step(dt: number): void {
  time += dt;
  opening += dt;
  sinceWake += dt;
  if (!document.hidden) idle += dt;

  if (opening > 4.6) title.classList.remove('show');
  // The line stays until the room is in view.
  if (opening > 8) line.classList.remove('show');
  const u = film.u;
  let lid = 0;
  let lights = 1;
  room.key.intensity = 0;
  const ratio = camera.aspect;

  if (opening < 8) {
    // Out in the snow first, then back into the room.
    const k = ease((opening - 1.5) / 6.3);
    camera.position.set(-0.3, 1.5, -0.9).lerp(WIDE, k);
    look.set(-0.3, 1.52, -2.4).lerp(WIDE_LOOK, k);
    camera.fov = 38;
    idle = 0;
  } else if (mode === 'awake' && nod === 0 && idle > DROWSY) nod = 0.001;

  if (nod > 0) {
    // Heavy eyes: once, twice, shut.
    nod += dt;
    lid = nod < 1 ? Math.sin(nod * Math.PI) * 0.55 : nod < 2.1 ? Math.sin(((nod - 1) / 1.1) * Math.PI) * 0.8 : ramp(nod, 2.1, 3);
    if (nod > 3.1) {
      nod = 0;
      visit = null;
      it.root.visible = false;
      torchOn = 0;
      setMode('asleep');
      cut(0);
    }
  }

  if (mode === 'asleep' && shot >= 0) {
    const s = SHOTS[shot]!;
    shotTime += dt;
    const k = shotTime / s.secs;
    camera.position.lerpVectors(s.from, s.to ?? s.from, ease(k));
    camera.position.x += Math.sin(time * 0.9) * 0.006;
    camera.position.y += Math.sin(time * 1.3) * 0.005;
    look.copy(s.look);
    camera.fov = s.fov;
    lights = s.lights;
    if (s.key) {
      room.key.color.set(s.key[0]);
      room.key.intensity = s.key[1];
      room.key.position.copy(s.key[2]);
    }
    if (shot !== 1) room.strings.forEach((_, i) => (room.strings[i] = Math.min(1, lights)));
    s.run?.(shotTime, dt);
    if (shot === 0) lid = 1 - ramp(shotTime, 0, 1);
    if (shotTime > s.secs) {
      if (shot === 1) cut(progress);
      else if (shot === SHOTS.length - 1) {
        // Morning, or something like it. It starts again.
        progress = 2;
        it.root.visible = false;
        setMode('awake');
        shot = -1;
        sinceWake = 2;
        opening = 0;
        black = 0;
        title.classList.add('show');
        line.classList.add('show');
      } else {
        progress = shot + 1;
        cut(shot === 0 ? 1 : progress);
        if (shot === 1) progress = Math.max(2, resume);
      }
    }
  } else if (opening >= 8) {
    awake(dt, time);
    camera.position.copy(WIDE);
    camera.position.x += Math.sin(time * 0.31) * 0.05 + beam.x * 0.1;
    camera.position.y += Math.sin(time * 0.47) * 0.02 + beam.y * 0.04;
    look.copy(WIDE_LOOK);
    look.x += beam.x * 0.22;
    look.y += beam.y * 0.08;
    // On a phone the television has to stay in the picture.
    look.x -= 0.32 * ramp(1.2 - ratio, 0, 0.6);
    camera.fov = 38;
    if (sinceWake < 1.5) lights = 0;
    else if (sinceWake < 2.2) lights = Math.sin(sinceWake * 40) > 0 ? 0.7 : 0.1;
    room.strings.forEach((_, i) => (room.strings[i] = lights));
  } else room.strings.forEach((_, i) => (room.strings[i] = 1));

  // Tall windows see as much of the room from side to side as they can.
  if (ratio < 1.5) camera.fov = Math.min(80, (2 * Math.atan((Math.tan((camera.fov * Math.PI) / 360) * 1.5) / Math.max(ratio, 0.5)) * 180) / Math.PI);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  // The flashlight.
  beam.lerp(aim, 1 - Math.exp(-7 * dt));
  ray.setFromCamera(beam, camera);
  room.torch.position.copy(camera.position).add(from.set(0.16, -0.22, 0.1));
  pointAt.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 4);
  room.torch.target.position.copy(pointAt);
  const torch = mode === 'awake' ? torchOn : 0;
  room.torch.intensity += (torch * 13 * (Math.sin(time * 31) > 0.97 ? 0.6 : 1) - room.torch.intensity) * Math.min(1, dt * 14);

  // Things that move by themselves.
  rocking = Math.max(0, rocking - dt * 0.16);
  const chair = shot >= 0 ? rock : Math.sin(time * 2.5) * 0.11 * ease(rocking);
  room.rocker.rotation.x = chair;
  bump = Math.max(0, bump - dt * 1.4);
  if (shot < 0) {
    lidUp *= sinceWake < 1.5 ? 1 : Math.exp(-dt * 9);
    room.gift.rotation.z = Math.sin(time * 42) * 0.02 * bump;
  }
  room.lid.rotation.x = -lidUp - Math.max(0, Math.sin(time * 21)) * 0.08 * bump;
  room.picture.rotation.z += (tilt - room.picture.rotation.z) * Math.min(1, dt * 7);
  if (fall >= 0) {
    fall += dt;
    const y = baubleHome.y - 4.9 * fall * fall;
    room.bauble.position.y = Math.max(0.03, y);
    if (y < 0.03) room.bauble.position.x = baubleHome.x - Math.min(1.1, (fall - 0.4) * 0.5) * 0.9;
    if (fall > 26) {
      fall = -1;
      room.bauble.position.copy(baubleHome);
    }
  }
  if (it.root.visible) {
    if (shot === 5) {
      it.root.rotation.x = chair;
      it.root.position.z = -1.3 + chair * 0.33;
    }
    // On the wide shot after you wake it holds perfectly still.
    const still = shot < 0 && !visit && sinceWake < 1.5;
    if (still) it.update(0, 0.5);
    else it.update(dt, time, shot === SHOTS.length - 1 && shotTime > 8.4 ? 16 : 6);
  }

  // Television.
  snowTv = Math.max(0, snowTv - dt * 1.6);
  tv.noise = Math.max(0.05, snowTv, black);
  tv.message = '';
  tv.draw(time);
  const red = mode === 'asleep';
  room.tvLight.color.set(red ? 0xff4a30 : 0x7dffb0);
  room.tvLight.intensity = (red ? 0.75 : 0.6) * (0.88 + 0.12 * Math.sin(time * 17) * Math.sin(time * 5.3)) + snowTv * 0.7;

  const now = new Date();
  const m = now.getMinutes() + now.getSeconds() / 60;
  room.minute.rotation.z = handMinute - (m / 60) * Math.PI * 2;
  room.hour.rotation.z = handHour - (((now.getHours() % 12) + m / 60) / 12) * Math.PI * 2;

  room.air.intensity += ((mode === 'asleep' && shot > 0 ? 0.1 : 0.42) - room.air.intensity) * (shot > 1 ? 1 : Math.min(1, dt * 2));
  // Shadows are drawn again only when something in them has moved.
  const moving = it.root.visible || rocking > 0 || rock !== 0 || bump > 0 || lidUp > 0.001 || (fall >= 0 && fall < 3) || time < 1;
  room.moon.shadow.needsUpdate ||= moving || wasMoving;
  room.torch.shadow.needsUpdate ||= room.torch.intensity > 0.05;
  wasMoving = moving;
  room.update(time, dt);
  u.t.value = time % 1000;
  u.lid.value = lid;
  u.snow.value = snowFilm;
  u.fade.value = (1 - black) * ramp(opening, 0, 2);
  const cold = mode === 'asleep' && shot > 0 ? 1 : 0;
  u.cold.value += (cold - u.cold.value) * Math.min(1, dt * 3);
  const frost = mode === 'asleep' ? Math.min(0.85, 0.15 + (Date.now() - (tv.log.at(-1)?.at ?? 0)) / 90000) : 0;
  u.frost.value += (frost - u.frost.value) * Math.min(1, dt * (mode === 'asleep' ? 0.6 : 1.6));
  sound.update(mode === 'asleep' ? Math.max(0, shot) / (SHOTS.length - 1) : 0, mode === 'asleep');
}
/** Where the hands of the model point when they are not turned. */
const handMinute = -2.36;
const handHour = -0.76;
/** Where the film goes on after the lights go out. */
let resume = 2;

function frame(ms: number): void {
  const raw = (ms - last) / 1000;
  last = ms;
  if (!held) {
    if (mode === 'awake') resume = progress;
    step(Math.min(0.1, Math.max(0.001, raw)));
    film.render();
    // Drop the sharpness if the machine cannot keep up.
    slow = raw > 0.048 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 70 && film.quality > 0.7) {
      film.quality -= 0.2;
      slow = 0;
      fit();
    }
  }
  requestAnimationFrame(frame);
}
let held = false;
await document.fonts.load('40px VT323').catch(() => {});
film.renderer.compile(scene, camera);
requestAnimationFrame((ms) => {
  last = ms;
  requestAnimationFrame(frame);
});

// For testing from the console.
Object.assign(window, {
  __it: {
    state: () => ({ mode, shot, shotTime, progress, idle, opening, visible: it.root.visible, visit: visit !== null, quality: film.quality, tris: film.renderer.info.render.triangles }),
    skip: () => (opening = 8),
    /** Holds one moment of one shot. */
    still(n: number, s: number) {
      held = true;
      opening = 20;
      nod = 0;
      title.style.display = line.style.display = 'none';
      if (n < 0) {
        mode = 'awake';
        shot = -1;
        sinceWake = 9;
        it.root.visible = false;
        for (let i = 0; i < s * 30; i++) (idle = 0), step(1 / 30);
      } else {
        if (mode !== 'asleep') setMode('asleep');
        cut(n);
        for (let i = 0; i < s * 30; i++) step(1 / 30);
      }
      film.render();
    },
    torch: (x: number, y: number) => (aim.set(x, y), (torchOn = 1)),
    visit(n: number) {
      visit = VISITS[n]!;
      visitTime = 0.6;
      visit.begin();
    },
    film,
    room,
    creature: it,
    play: () => (held = false),
  },
});
