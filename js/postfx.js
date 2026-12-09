import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Effet "cassette VHS / caméscope" : grain, lignes, aberration chromatique,
// vignette, déformation qui augmente quand la santé mentale baisse.
const VHSShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    distortion: { value: 0 },
    glitch: { value: 0 },
    resolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float distortion;
    uniform float glitch;
    uniform vec2 resolution;
    varying vec2 vUv;

    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      // léger bombé d'écran cathodique
      uv = 0.5 + c * (1.0 + 0.045 * dot(c, c));

      // tremblement horizontal par ligne (bande de tracking)
      float band = smoothstep(0.0, 0.03, 0.03 - abs(fract(uv.y - time * 0.07) - 0.5));
      float jitter = (rand(vec2(floor(uv.y * 180.0), floor(time * 24.0))) - 0.5);
      uv.x += jitter * (0.0012 + distortion * 0.01 + glitch * 0.06) + band * 0.004;

      // vague de folie quand la santé mentale est basse
      uv.x += sin(uv.y * 14.0 + time * 2.3) * distortion * 0.006;

      float ca = 0.0012 + distortion * 0.006 + glitch * 0.02;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + vec2(ca, 0.0)).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - vec2(ca, 0.0)).b;

      // lignes de balayage
      col *= 0.93 + 0.07 * sin(uv.y * resolution.y * 1.4);
      // grain
      float g = rand(uv * (time + 1.0)) - 0.5;
      col += g * (0.07 + distortion * 0.12 + glitch * 0.5);
      // bande de tracking plus claire
      col += band * 0.04;
      // légère désaturation "cassette"
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(lum), 0.15 + distortion * 0.25);
      // vignette
      col *= smoothstep(0.85, 0.28, length(c));
      // hors écran : noir
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.vhs = new ShaderPass(VHSShader);
    this.composer.addPass(this.vhs);
    this.composer.addPass(new OutputPass());
    this.enabled = true;
    this.glitch = 0;
  }

  setSize(w, h) {
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    this.vhs.uniforms.resolution.value.set(w * pr, h * pr);
  }

  render(time, distortion, dt) {
    this.glitch = Math.max(0, this.glitch - dt * 1.5);
    if (!this.enabled) {
      this.renderer.render(this.composer.passes[0].scene, this.composer.passes[0].camera);
      return;
    }
    this.vhs.uniforms.time.value = time;
    this.vhs.uniforms.distortion.value = distortion;
    this.vhs.uniforms.glitch.value = this.glitch;
    this.composer.render(dt);
  }
}
