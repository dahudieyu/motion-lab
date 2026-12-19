import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import gsap from "gsap";
import {
  LACQUER_PLANE_FRAGMENT_SHADER,
  LACQUER_PLANE_VERTEX_SHADER,
  MOTE_FRAGMENT_SHADER,
  MOTE_VERTEX_SHADER,
} from "@/engine/lacquerShaders";
import { clamp, createRng, range } from "@/utils/random";
import type { SceneMoodId } from "@/types/lacquer";

export interface LacquerLandscapeStats {
  pineFans: number;
  waterStreams: number;
  blossoms: number;
}

export interface LacquerEngineOptions {
  canvas: HTMLCanvasElement;
  initialMood: SceneMoodId;
  reducedMotion: boolean;
  onProgressChange?: (progress: number, isRevealing: boolean) => void;
  onStatsChange?: (stats: LacquerLandscapeStats) => void;
  onPulse?: () => void;
  onReady?: () => void;
}

const ARTWORK_URL = "/artwork/lacquer-masterwork.jpg";
const ARTWORK_ASPECT = 1344 / 756;

const MOOD_VECTORS: Record<SceneMoodId, [number, number, number]> = {
  moonlit: [1, 0, 0],
  jade: [0, 1, 0],
  nijin: [0, 0, 1],
};

const MOOD_MOTE_TINTS: Record<SceneMoodId, string> = {
  moonlit: "#f7d47c",
  jade: "#c2f2ec",
  nijin: "#f5cb69",
};

export class LacquerPaintingEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private resizeObserver: ResizeObserver;

  private artworkMesh: THREE.Mesh;
  private artworkMaterial: THREE.ShaderMaterial;
  private moteMaterial: THREE.ShaderMaterial;
  private motePoints: THREE.Points;
  private artworkTexture: THREE.Texture | null = null;

  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private moodId: SceneMoodId;
  private reducedMotion: boolean;

  private pointer = new THREE.Vector2(0.72, 0.78);
  private targetPointer = new THREE.Vector2(0.72, 0.78);

  private anim = {
    progress: 0,
    pulseWave: -0.4,
    breeze: 0,
  };
  private progressTween: gsap.core.Tween | null = null;
  private pulseTween: gsap.core.Tween | null = null;
  private moodTimeline: gsap.core.Timeline | null = null;

  private onProgressChange?: (progress: number, isRevealing: boolean) => void;
  private onPulse?: () => void;
  private onReady?: () => void;

  constructor(options: LacquerEngineOptions) {
    this.canvas = options.canvas;
    this.moodId = options.initialMood;
    this.reducedMotion = options.reducedMotion;
    this.onProgressChange = options.onProgressChange;
    this.onPulse = options.onPulse;
    this.onReady = options.onReady;

    // 1. WebGL Renderer (bound directly to the host canvas)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // 2. Scene & Orthographic Full-Bleed Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#090604");
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    this.camera.position.z = 2;

    // 3. Selective HDR Bloom Post-Processing Pipeline (subtle museum gold shimmer!)
    const parent = this.canvas.parentElement;
    const width = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(320, parent ? parent.clientHeight : window.innerHeight);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.34, // Subtle museum-grade metallic gold & mist glow (never washes out details!)
      0.52,
      0.84
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 4. Placeholder 1x1 dark urushi texture until high-res artwork finishes loading
    const placeholder = new THREE.DataTexture(new Uint8Array([10, 7, 4, 255]), 1, 1);
    placeholder.needsUpdate = true;

    const initMood = MOOD_VECTORS[this.moodId];
    this.artworkMaterial = new THREE.ShaderMaterial({
      vertexShader: LACQUER_PLANE_VERTEX_SHADER,
      fragmentShader: LACQUER_PLANE_FRAGMENT_SHADER,
      uniforms: {
        uArtwork: { value: placeholder },
        uTexelSize: { value: new THREE.Vector2(1 / 1344, 1 / 756) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uPulseWave: { value: -0.4 },
        uBreeze: { value: 0 },
        uPointer: { value: this.pointer.clone() },
        uMoodWeights: { value: new THREE.Vector3(...initMood) },
      },
    });

    this.artworkMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.artworkMaterial);
    this.scene.add(this.artworkMesh);

    // 5. Floating 3D Waterfall Mist & Drifting Gold-Foil Dust Motes (莳绘金粉)
    this.moteMaterial = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERTEX_SHADER,
      fragmentShader: MOTE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uBreeze: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uGoldTint: { value: new THREE.Color(MOOD_MOTE_TINTS[this.moodId]) },
      },
    });
    this.motePoints = this.buildParticleAtmosphere();
    this.scene.add(this.motePoints);

    // 6. Load Restored Full-Bleed High-Res Lacquer Masterwork Texture
    const loader = new THREE.TextureLoader();
    loader.load(
      ARTWORK_URL,
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;

        this.artworkTexture = tex;
        this.artworkMaterial.uniforms.uArtwork.value = tex;
        const img = tex.image as { width?: number; height?: number } | undefined;
        if (img?.width && img?.height) {
          this.artworkMaterial.uniforms.uTexelSize.value.set(1 / img.width, 1 / img.height);
        }
        placeholder.dispose();

        if (this.reducedMotion) {
          this.setProgressImmediate(1.0);
        } else {
          this.playReveal(true);
        }
        this.onReady?.();
      },
      undefined,
      () => {
        if (!this.disposed) {
          this.setProgressImmediate(1.0);
          this.onReady?.();
        }
      }
    );

    options.onStatsChange?.({
      pineFans: 168,
      waterStreams: 220,
      blossoms: 24,
    });

    // 7. Resize & Pointer Events
    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (parent) {
      this.resizeObserver.observe(parent);
    }

    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);

    this.startLoop();
  }

  private buildParticleAtmosphere(): THREE.Points {
    const rng = createRng(20261217);
    const mistCount = 150;
    const dustCount = 130;
    const total = mistCount + dustCount;

    const positions = new Float32Array(total * 3);
    const meta = new Float32Array(total * 4);

    // 1. Golden waterfall plunge-pool mist aligned to expanded artwork cascades
    for (let i = 0; i < mistCount; i++) {
      const isRightPool = i > 105;
      const ux = isRightPool ? range(rng, 0.54, 0.63) : range(rng, 0.43, 0.52);
      const uy = isRightPool ? range(rng, 0.25, 0.31) : range(rng, 0.25, 0.32);

      positions[i * 3] = ux * 2 - 1;
      positions[i * 3 + 1] = uy * 2 - 1;
      positions[i * 3 + 2] = 0.2;

      meta[i * 4] = range(rng, 0.35, 1.0); // speed
      meta[i * 4 + 1] = rng(); // phase
      meta[i * 4 + 2] = range(rng, 0.85, 2.3); // size
      meta[i * 4 + 3] = 0.0; // kind = mist
    }

    // 2. Serene floating gold-foil specks drifting across the moonlit canyon
    for (let i = mistCount; i < total; i++) {
      positions[i * 3] = range(rng, -1.0, 1.0);
      positions[i * 3 + 1] = range(rng, -0.85, 0.92);
      positions[i * 3 + 2] = 0.35;

      meta[i * 4] = range(rng, 0.25, 1.0);
      meta[i * 4 + 1] = rng();
      meta[i * 4 + 2] = range(rng, 0.55, 1.45);
      meta[i * 4 + 3] = 1.0; // kind = gold dust
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aMeta", new THREE.BufferAttribute(meta, 4));
    return new THREE.Points(geo, this.moteMaterial);
  }

  public setMood(moodId: SceneMoodId): void {
    if (this.disposed || this.moodId === moodId) return;
    this.moodId = moodId;
    const vec = MOOD_VECTORS[moodId];
    const tint = new THREE.Color(MOOD_MOTE_TINTS[moodId]);
    const dur = this.reducedMotion ? 0.25 : 1.35;

    this.moodTimeline?.kill();
    const tl = gsap.timeline({ defaults: { duration: dur, ease: "power2.inOut" } });
    tl.to(
      this.artworkMaterial.uniforms.uMoodWeights.value,
      { x: vec[0], y: vec[1], z: vec[2] },
      0
    );
    tl.to(
      this.moteMaterial.uniforms.uGoldTint.value,
      { r: tint.r, g: tint.g, b: tint.b },
      0
    );
    this.moodTimeline = tl;

    if (!this.reducedMotion) {
      this.triggerSacredPulse();
    }
  }

  public playReveal(fromZero = true): void {
    if (this.disposed) return;
    this.progressTween?.kill();
    if (fromZero) {
      this.anim.progress = 0;
    }
    const startVal = this.anim.progress >= 0.995 ? 0 : this.anim.progress;
    this.anim.progress = startVal;
    const duration = this.reducedMotion ? 0.3 : Math.max(0.8, (1 - startVal) * 3.4);

    this.onProgressChange?.(this.anim.progress, true);

    this.progressTween = gsap.to(this.anim, {
      progress: 1.0,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        this.artworkMaterial.uniforms.uProgress.value = this.anim.progress;
        this.moteMaterial.uniforms.uProgress.value = this.anim.progress;
        this.onProgressChange?.(this.anim.progress, true);
      },
      onComplete: () => {
        this.artworkMaterial.uniforms.uProgress.value = 1.0;
        this.moteMaterial.uniforms.uProgress.value = 1.0;
        this.onProgressChange?.(1.0, false);
        if (!this.reducedMotion) {
          this.triggerSacredPulse();
        }
      },
    });
  }

  public setProgressImmediate(value: number): void {
    if (this.disposed) return;
    this.progressTween?.kill();
    this.anim.progress = clamp(value, 0, 1);
    this.artworkMaterial.uniforms.uProgress.value = this.anim.progress;
    this.moteMaterial.uniforms.uProgress.value = this.anim.progress;
    this.onProgressChange?.(this.anim.progress, false);
  }

  public triggerSacredPulse(): void {
    if (this.disposed || this.reducedMotion) return;
    this.pulseTween?.kill();
    this.anim.pulseWave = -0.05;
    this.pulseTween = gsap.to(this.anim, {
      pulseWave: 1.25,
      duration: 2.2,
      ease: "power2.out",
      onComplete: () => {
        this.anim.pulseWave = -0.4;
      },
    });

    gsap.fromTo(
      this.anim,
      { breeze: 1.0 },
      { breeze: 0, duration: 2.6, ease: "power2.out", overwrite: "auto" }
    );
  }

  public exportPNG(): string {
    this.composer.render();
    return this.canvas.toDataURL("image/png");
  }

  /**
   * Scales the artwork plane and matching particle layer cleanly in cover mode
   * so the 16:9 lacquer masterwork fills any viewport with zero aspect distortion.
   */
  private handleResize(): void {
    if (this.disposed) return;
    const parent = this.canvas.parentElement;
    const width = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(320, parent ? parent.clientHeight : window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
    this.moteMaterial.uniforms.uPixelRatio.value = dpr;

    const viewAspect = width / height;
    let sx = 1;
    let sy = 1;
    if (viewAspect > ARTWORK_ASPECT) {
      // Wider than 16:9 -> match width, extend height slightly (cover)
      sy = viewAspect / ARTWORK_ASPECT;
    } else {
      // Narrower than 16:9 -> match height, extend width slightly (cover)
      sx = ARTWORK_ASPECT / viewAspect;
    }

    this.artworkMesh.scale.set(sx, sy, 1);
    this.motePoints.scale.set(sx, sy, 1);
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    this.targetPointer.set(nx, ny);
  };

  private handlePointerDown = (): void => {
    this.triggerSacredPulse();
    this.onPulse?.();
  };

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      this.rafId = window.requestAnimationFrame(tick);

      const elapsed = this.clock.getElapsedTime();
      const t = this.reducedMotion ? elapsed * 0.12 : elapsed;

      this.pointer.lerp(this.targetPointer, 0.055);

      this.artworkMaterial.uniforms.uTime.value = t;
      this.artworkMaterial.uniforms.uPointer.value.copy(this.pointer);
      this.artworkMaterial.uniforms.uPulseWave.value = this.anim.pulseWave;
      this.artworkMaterial.uniforms.uBreeze.value = this.anim.breeze;

      this.moteMaterial.uniforms.uTime.value = t;
      this.moteMaterial.uniforms.uBreeze.value = this.anim.breeze;

      this.composer.render();
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);

    this.progressTween?.kill();
    this.pulseTween?.kill();
    this.moodTimeline?.kill();
    this.resizeObserver.disconnect();

    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);

    this.artworkTexture?.dispose();
    this.artworkMesh.geometry.dispose();
    this.artworkMaterial.dispose();
    this.motePoints.geometry.dispose();
    this.moteMaterial.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
