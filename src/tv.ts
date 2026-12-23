// What is on television: the record it keeps of you. Everything on it is read in this browser and stays there.
import * as THREE from 'three';

export type Mode = 'awake' | 'asleep' | 'away';
export interface Entry {
  mode: Mode;
  at: number;
}

const two = (n: number): string => String(n).padStart(2, '0');
export const clock = (ms: number, sec = false): string => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}${sec ? `:${two(d.getSeconds())}` : ''}`;
};
export const span = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s >= 86400 ? `${Math.floor(s / 86400)} D ${Math.floor((s % 86400) / 3600)} H` : s >= 3600 ? `${Math.floor(s / 3600)} H ${Math.floor((s % 3600) / 60)} M` : s >= 60 ? `${Math.floor(s / 60)} M ${s % 60} S` : `${s} S`;
};
const WORD: Record<Mode, string> = { awake: 'AWAKE', asleep: 'ASLEEP', away: 'GONE' };

export class Tv {
  readonly texture: THREE.CanvasTexture;
  readonly log: Entry[] = [];
  /** Replaces the picture: snow on the screen, or a line of text. */
  noise = 0;
  message = '';
  night = 1;
  lastSeen = 0;
  place = '';
  battery = '';
  private readonly c: CanvasRenderingContext2D;
  private readonly grain: ImageData;
  private readonly small: HTMLCanvasElement;

  constructor() {
    const cv = document.createElement('canvas');
    cv.width = 640;
    cv.height = 480;
    this.c = cv.getContext('2d')!;
    this.small = document.createElement('canvas');
    this.small.width = 160;
    this.small.height = 120;
    this.grain = new ImageData(160, 120);
    this.texture = new THREE.CanvasTexture(cv);
    this.texture.colorSpace = THREE.SRGBColorSpace;
  }

  note(mode: Mode, at = Date.now()): void {
    this.log.push({ mode, at });
    if (this.log.length > 400) this.log.shift();
  }

  draw(t: number, now = Date.now()): void {
    const c = this.c;
    const last = this.log.at(-1);
    const mode = last?.mode ?? 'awake';
    const red = mode === 'asleep';
    c.globalAlpha = 1;
    c.fillStyle = red ? '#1a0303' : '#03130b';
    c.fillRect(0, 0, 640, 480);
    const ink = red ? '#ff5a3c' : '#8dffb0';
    c.fillStyle = ink;
    c.textBaseline = 'top';
    const say = (s: string, x: number, y: number, size: number, right = false): void => {
      c.font = `${size}px VT323, monospace`;
      c.textAlign = right ? 'right' : 'left';
      c.fillText(s, x, y);
    };
    if (this.message) {
      c.font = '92px VT323, monospace';
      c.textAlign = 'center';
      this.message.split('\n').forEach((l, i, a) => c.fillText(l, 320, 240 - a.length * 46 + i * 92));
    } else {
      say(`NIGHT ${this.night}`, 36, 26, 50);
      say(clock(now, true), 604, 26, 50, true);
      if (Math.floor(t * 2) % 2 || !red) say(WORD[mode], 32, 72, 138);
      say(span(now - (last?.at ?? now)), 604, 108, 72, true);
      // The trace: high when you are awake, low when you sleep, broken when you are gone.
      const from = Math.min(this.log[0]?.at ?? now, now - 60000);
      const X = (at: number): number => 36 + ((at - from) / (now - from)) * 568;
      const Y = { awake: 232, asleep: 318, away: 344 };
      c.strokeStyle = ink;
      c.globalAlpha = 0.25;
      c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        c.beginPath();
        c.moveTo(36 + i * 71, 216);
        c.lineTo(36 + i * 71, 352);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.lineWidth = 6;
      c.beginPath();
      this.log.forEach((e, i) => {
        const x = X(e.at);
        const y = Y[e.mode];
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
        c.lineTo(X(this.log[i + 1]?.at ?? now), y);
      });
      c.stroke();
      const lines = this.log.slice(-3, -1).map((e, i, a) => `${clock(e.at)}  ${WORD[e.mode]}  ${span((this.log[this.log.length - a.length + i]?.at ?? now) - e.at)}`);
      if (lines.length < 2 && this.lastSeen) lines.unshift(`LAST SEEN ${span(now - this.lastSeen)} AGO`);
      if (lines.length < 2) lines.unshift([this.place, this.battery].filter(Boolean).join('  '));
      lines.slice(-2).forEach((l, i) => say(l, 36, 364 + i * 46, 48));
    }
    if (this.noise > 0.01) {
      const d = this.grain.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = d[i + 1] = d[i + 2] = Math.random() * 255;
        d[i + 3] = 255;
      }
      this.small.getContext('2d')!.putImageData(this.grain, 0, 0);
      c.globalAlpha = Math.min(1, this.noise);
      c.imageSmoothingEnabled = false;
      c.drawImage(this.small, 0, 0, 640, 480);
      c.globalAlpha = 1;
    }
    c.fillStyle = 'rgba(0,0,0,.28)';
    for (let y = 0; y < 480; y += 4) c.fillRect(0, y, 640, 2);
    c.fillStyle = 'rgba(255,255,255,.05)';
    c.fillRect(0, ((t * 70) % 600) - 100, 640, 70);
    this.texture.needsUpdate = true;
  }
}
