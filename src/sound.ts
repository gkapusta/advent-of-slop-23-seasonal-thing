// Wind, a clock, a low synthesizer, and a music box with the first bars of Shchedryk (Mykola Leontovych, 1916).
export class Sound {
  on = false;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private low!: GainNode;
  private lowFilter!: BiquadFilterNode;
  private echo!: GainNode;
  private nextTick = 0;
  private nextNote = 0;
  private step = 0;
  private nextBeat = 0;

  start(): void {
    this.on = true;
    if (this.ctx) {
      void this.ctx.resume();
      this.out.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.2);
      return;
    }
    const a = (this.ctx = new AudioContext());
    this.out = a.createGain();
    this.out.gain.value = 0;
    this.out.gain.setTargetAtTime(0.8, a.currentTime, 0.8);
    const squash = a.createDynamicsCompressor();
    this.out.connect(squash).connect(a.destination);
    this.noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A room to ring in.
    const hall = a.createConvolver();
    const ir = a.createBuffer(2, a.sampleRate * 2.6, a.sampleRate);
    for (let k = 0; k < 2; k++) {
      const c = ir.getChannelData(k);
      for (let i = 0; i < c.length; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / c.length) ** 3.2;
    }
    hall.buffer = ir;
    this.echo = a.createGain();
    this.echo.gain.value = 0.32;
    this.echo.connect(hall).connect(this.out);
    const wind = a.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 420;
    f.Q.value = 2.2;
    const g = a.createGain();
    g.gain.value = 0.07;
    for (const [hz, depth, to] of [[0.07, 190, f.frequency], [0.11, 0.035, g.gain]] as const) {
      const l = a.createOscillator();
      l.frequency.value = hz;
      const lg = a.createGain();
      lg.gain.value = depth;
      l.connect(lg).connect(to);
      l.start();
    }
    wind.connect(f).connect(g).connect(this.out);
    wind.start();
    // Two saws a hair apart, very low.
    this.low = a.createGain();
    this.low.gain.value = 0;
    this.lowFilter = a.createBiquadFilter();
    this.lowFilter.type = 'lowpass';
    this.lowFilter.frequency.value = 130;
    this.lowFilter.Q.value = 5;
    for (const hz of [36.7, 36.95, 55.2]) {
      const o = a.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz;
      o.connect(this.low);
      o.start();
    }
    this.low.connect(this.lowFilter).connect(this.out);
    this.nextTick = this.nextNote = this.nextBeat = a.currentTime + 0.5;
  }

  stop(): void {
    this.on = false;
    if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  private burst(at: number, len: number, hz: number, q: number, vol: number, type: BiquadFilterType = 'bandpass'): void {
    const a = this.ctx!;
    const s = a.createBufferSource();
    s.buffer = this.noise;
    const f = a.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    const g = a.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g);
    g.connect(this.out);
    g.connect(this.echo);
    s.start(at, Math.random() * 2, len + 0.05);
  }

  private tone(at: number, hz: number, len: number, vol: number, type: OscillatorType, to = hz): void {
    const a = this.ctx!;
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    o.frequency.exponentialRampToValueAtTime(to, at + len);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g);
    g.connect(this.out);
    g.connect(this.echo);
    o.start(at);
    o.stop(at + len + 0.05);
  }

  /** Called every frame. `dread` runs from 0 to 1. */
  update(dread: number, asleep: boolean): void {
    const a = this.ctx;
    if (!a || !this.on || a.state !== 'running') return;
    const now = a.currentTime;
    this.low.gain.setTargetAtTime(asleep ? 0.05 + dread * 0.1 : 0.022, now, 0.6);
    this.lowFilter.frequency.setTargetAtTime(90 + dread * 330, now, 0.8);
    for (; this.nextTick < now + 0.1; this.nextTick += 1) {
      this.burst(this.nextTick, 0.03, this.step % 2 ? 2300 : 2900, 9, 0.16);
    }
    // Four notes going round. They slow down and go flat as you sleep.
    const bar = [466.16, 440, 466.16, 392];
    const time = [0, 1, 1.5, 2];
    const beat = asleep ? 0.62 + dread * 0.35 : 0.42;
    if (this.nextNote < now + 0.1) {
      this.nextNote = Math.max(this.nextNote, now);
      const bars = this.step++ % 16;
      if (bars < 12) {
        const flat = asleep ? 1 - dread * 0.055 : 1;
        bar.forEach((hz, i) => {
          if (asleep && Math.random() < dread * 0.3) return;
          const at = this.nextNote + time[i]! * beat;
          this.tone(at, hz * 2 * flat, 1.5, 0.05, 'sine');
          this.tone(at, hz * 5.4 * flat, 0.35, 0.012, 'sine');
        });
        const under = [196, 174.61, 155.56, 146.83][(bars >> 1) % 4]!;
        if (bars > 3 && bars % 2 === 0) this.tone(this.nextNote, under * 2 * flat, 2.4, 0.032, 'sine');
      }
      this.nextNote += beat * 3;
    }
    if (asleep && this.nextBeat < now + 0.1) {
      this.nextBeat = Math.max(this.nextBeat, now);
      const v = 0.12 + dread * 0.3;
      this.tone(this.nextBeat, 62, 0.16, v, 'sine', 38);
      this.tone(this.nextBeat + 0.23, 54, 0.18, v * 0.7, 'sine', 34);
      this.nextBeat += 1.25 - dread * 0.55;
    }
  }

  private go(f: (now: number) => void): void {
    if (this.ctx && this.on && this.ctx.state === 'running') f(this.ctx.currentTime + 0.01);
  }
  /** Claws on a wooden floor. */
  skitter(n = 9): void {
    this.go((t) => {
      for (let i = 0; i < n; i++) this.burst(t + i * 0.055 + Math.random() * 0.025, 0.035, 2600 + Math.random() * 2200, 5, 0.22 * (1 - i / (n + 4)));
    });
  }
  creak(): void {
    this.go((t) => {
      for (let i = 0; i < 16; i++) this.tone(t + i * 0.035 + Math.random() * 0.01, 210 + i * 7 + Math.random() * 30, 0.04, 0.035, 'sawtooth');
    });
  }
  clink(): void {
    this.go((t) => {
      for (let i = 0; i < 7; i++) this.tone(t + i * i * 0.012, 2500 + Math.random() * 3600, 0.3, 0.035, 'sine');
      this.burst(t, 0.18, 6000, 1, 0.18, 'highpass');
    });
  }
  click(): void {
    this.go((t) => this.burst(t, 0.05, 1500, 3, 0.35));
  }
  wake(): void {
    this.go((t) => {
      for (const hz of [587, 622, 659, 1244, 1318]) this.tone(t, hz, 1.1, 0.045, 'sawtooth', hz * 0.985);
      this.tone(t, 90, 0.7, 0.45, 'sine', 32);
    });
  }
  growl(): void {
    this.go((t) => {
      for (let i = 0; i < 26; i++) this.tone(t + i * 0.042, 70 + Math.random() * 28, 0.07, 0.11, 'sawtooth', 45);
    });
  }
  scream(): void {
    this.go((t) => {
      for (let i = 0; i < 9; i++) this.tone(t, 500 + i * 173, 0.95, 0.07, 'sawtooth', 900 + i * 260);
      this.burst(t, 1, 2400, 0.7, 0.55);
      this.tone(t, 110, 1, 0.5, 'square', 30);
    });
  }
}
