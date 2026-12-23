// The look: glow round the lights, then everything a worn print adds.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const shader = {
  uniforms: {
    tDiffuse: { value: null },
    t: { value: 0 },
    aspect: { value: 1.6 },
    height: { value: 800 },
    /** Share of the height under each black bar. */
    bar: { value: 0 },
    frost: { value: 0 },
    lid: { value: 0 },
    snow: { value: 0 },
    fade: { value: 1 },
    cold: { value: 0 },
  },
  vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float t, aspect, height, bar, frost, lid, snow, fade, cold; varying vec2 u;
    float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fern(vec2 p) { float a = 0.0, w = 0.55; for (int i = 0; i < 5; i++) { a += w * abs(n(p) * 2.0 - 1.0); p = mat2(1.6, 1.2, -1.2, 1.6) * p; w *= 0.5; } return a; }
    void main() {
      float frame = floor(t * 24.0);
      // The print never sits quite still in the gate.
      vec2 q = u + (vec2(h(vec2(frame, 1.0)), h(vec2(frame, 2.0))) - 0.5) * 0.0009;
      vec2 c = q - 0.5;
      vec2 s = vec2(c.x * aspect, c.y);
      float r2 = dot(s, s) / (0.25 * aspect * aspect + 0.25);
      float edge = max(abs(c.x) * 2.0, abs(c.y) * 2.0 / (1.0 - bar * 2.0));
      float ice = 0.0;
      if (frost > 0.01) {
        float f = fern(s * 7.0);
        float reach = 1.12 - frost * 0.5;
        ice = smoothstep(reach, reach + 0.34, length(c * vec2(1.9, 1.7)) + (0.45 - f) * 0.35) * min(1.0, frost * 1.5);
        q += (vec2(n(s * 24.0), n(s * 24.0 + 9.0)) - 0.5) * 0.03 * ice;
      }
      vec2 ca = c * r2 * 0.0045;
      vec3 col = vec3(texture2D(tDiffuse, q + ca).r, texture2D(tDiffuse, q).g, texture2D(tDiffuse, q - ca).b);
      // Red halation, teal in the shadows, amber in the light.
      float l = dot(col, vec3(0.3, 0.55, 0.15));
      col += vec3(0.05, 0.008, 0.0) * smoothstep(0.5, 1.0, l);
      col = mix(col, col * vec3(0.78, 1.0, 1.16), (1.0 - smoothstep(0.0, 0.45, l)) * 0.6);
      col = mix(col, col * vec3(1.07, 1.0, 0.88), smoothstep(0.25, 0.9, l) * (1.0 - cold));
      col = mix(col, vec3(l) * vec3(0.72, 0.92, 1.15), cold * 0.45);
      col = col * 0.965 + vec3(0.012, 0.014, 0.018);
      col = mix(col, vec3(0.62, 0.76, 0.88) * (0.28 + 0.5 * fern(s * 15.0)), ice * 0.62);
      col *= 1.0 - 0.62 * smoothstep(0.25, 1.05, r2);
      vec2 gp = floor(u * vec2(aspect, 1.0) * min(height, 900.0));
      float g = fract(52.9829189 * fract(dot(gp + frame * vec2(5.588, 3.23), vec2(0.06711056, 0.00583715))));
      g = mix(g, fract(sin(dot(gp, vec2(12.9898, 78.233)) + mod(frame, 97.0) * 1.7) * 43758.5453), 0.85);
      col += (g - 0.5) * (0.085 - 0.045 * l);
      // Now and then a scratch or a speck.
      float sx = h(vec2(floor(t * 3.0), 7.0));
      col += smoothstep(0.0009, 0.0, abs(u.x - sx)) * step(0.86, h(vec2(floor(t * 3.0), 3.0))) * 0.07 * n(vec2(u.y * 8.0, frame));
      vec2 sp = vec2(h(vec2(frame, 5.0)), h(vec2(frame, 6.0)));
      col *= 1.0 - smoothstep(0.004, 0.002, length((u - sp) * vec2(aspect, 1.0))) * step(0.93, h(vec2(frame, 8.0))) * 0.7;
      float w = h(vec2(floor(u.x * 260.0), floor(u.y * 170.0)) * 0.13 + frame * 0.71);
      col = mix(col, vec3(w * 0.75) * (0.75 + 0.25 * sin(u.y * 700.0)), snow);
      // Eyelids.
      float open = (1.0 - lid) * 0.62 * (1.0 - 0.55 * c.x * c.x * 4.0 * step(0.001, lid));
      col *= lid <= 0.001 ? 1.0 : smoothstep(0.0, 0.09, open - abs(c.y));
      col *= fade;
      if (abs(u.y - 0.5) > 0.5 - bar) col = vec3(0.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Film {
  readonly u: Record<keyof typeof shader.uniforms, { value: number }>;
  readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.75, 0.85);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    const pass = new ShaderPass(shader);
    this.composer.addPass(pass);
    this.u = pass.uniforms as unknown as typeof this.u;
  }

  /** Less sharp when the machine is slow. */
  quality = 1;

  resize(w: number, h: number): void {
    const dpr = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2.6e6 / (w * h))) * this.quality;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.u.aspect.value = w / h;
    this.u.height.value = h * dpr;
    // A wide window gets the wide screen.
    this.u.bar.value = w / h > 1.2 ? Math.max(0, (1 - w / h / 2.2) / 2) : 0;
  }

  render(): void {
    this.composer.render();
  }
}
