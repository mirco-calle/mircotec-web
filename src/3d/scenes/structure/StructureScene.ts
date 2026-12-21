import {
  AnimationMixer,
  Box3,
  DirectionalLight,
  FogExp2,
  GridHelper,
  Group,
  HemisphereLight,
  LoopOnce,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PMREMGenerator,
  Vector3,
} from 'three';
import type { PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../../engine/dispose';
import type { Disposable, Updatable } from '../../engine/types';
import { clamp01, type ScrollState } from '../../scroll/progress';

interface CameraStop {
  progress: number;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  rotY: number;
}

const DESKTOP_STOPS: readonly CameraStop[] = [
  // Intro: structure sits majestically behind Mirco's hero block
  { progress: 0.0, camX: 26, camY: 16, camZ: 34, lookX: -2, lookY: 8, lookZ: 0, rotY: -0.25 },
  // Chapter 01 (text left): structure framed on the right, low-to-mid view
  { progress: 0.34, camX: 28, camY: 13, camZ: 28, lookX: -6, lookY: 7, lookZ: 0, rotY: 0.35 },
  // Chapter 02 (text right): structure framed on the left, mid elevation
  { progress: 0.67, camX: -26, camY: 18, camZ: 28, lookX: 6, lookY: 9, lookZ: 0, rotY: 0.95 },
  // Chapter 03 (text left): full 8-level building hero 3/4 view on the right
  { progress: 1.0, camX: 30, camY: 22, camZ: 34, lookX: -6, lookY: 10, lookZ: 0, rotY: 1.55 },
];

const MOBILE_STOPS: readonly CameraStop[] = [
  { progress: 0.0, camX: 34, camY: 18, camZ: 44, lookX: 0, lookY: 8, lookZ: 0, rotY: -0.2 },
  { progress: 0.34, camX: 30, camY: 15, camZ: 38, lookX: 0, lookY: 7, lookZ: 0, rotY: 0.4 },
  { progress: 0.67, camX: -30, camY: 20, camZ: 38, lookX: 0, lookY: 9, lookZ: 0, rotY: 1.0 },
  { progress: 1.0, camX: 32, camY: 24, camZ: 44, lookX: 0, lookY: 10, lookZ: 0, rotY: 1.6 },
];

const MIN_TIME = 0.0334;
const MAX_TIME = 9.999;

export interface StructureSceneOptions {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  scrollState: ScrollState;
  modelUrl: string;
}

export class StructureScene implements Updatable, Disposable {
  private readonly root = new Group();
  private readonly pivot = new Group();
  private readonly targetPos = new Vector3();
  private readonly targetLook = new Vector3();
  private readonly currentLook = new Vector3(0, 8, 0);
  private readonly camera: PerspectiveCamera;
  private readonly scrollState: ScrollState;
  private readonly scene: Scene;
  private readonly envTarget: WebGLRenderTarget;

  private mixer: AnimationMixer | null = null;
  private modelRoot: Group | null = null;
  private smoothedProgress = 0;
  private targetRotY = -0.25;
  private initialized = false;
  private disposed = false;

  constructor(opts: StructureSceneOptions) {
    this.scene = opts.scene;
    this.camera = opts.camera;
    this.scrollState = opts.scrollState;
    this.root.add(this.pivot);
    this.scene.add(this.root);

    // Subtle distance fog so far edges blend without dulling the concrete structure
    this.scene.fog = new FogExp2(0x0a0e27, 0.0038);

    // Procedural studio IBL (zero extra download) so PBR concrete receives 360° light
    const pmrem = new PMREMGenerator(opts.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 3-point architectural lighting rig tuned for #0A0E27 navy backdrop
    const hemi = new HemisphereLight(0xdbeafe, 0x1e293b, 1.45);
    this.root.add(hemi);

    const key = new DirectionalLight(0xffffff, 2.8);
    key.position.set(30, 46, 32);
    this.root.add(key);

    const fill = new DirectionalLight(0x60a5fa, 1.25);
    fill.position.set(-32, 22, 18);
    this.root.add(fill);

    const rim = new DirectionalLight(0x34d399, 1.35);
    rim.position.set(-18, 28, -32);
    this.root.add(rim);

    // Subtle engineering blueprint grid at base level
    const grid = new GridHelper(84, 28, 0x3b82f6, 0x1e3a8a);
    grid.position.y = -0.05;
    if (Array.isArray(grid.material)) {
      for (const m of grid.material) {
        m.opacity = 0.36;
        m.transparent = true;
      }
    } else {
      grid.material.opacity = 0.36;
      grid.material.transparent = true;
    }
    this.root.add(grid);
  }

  async load(modelUrl: string): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(modelUrl);

    if (this.disposed) {
      disposeObject(gltf.scene);
      return;
    }

    const modelRoot = gltf.scene;
    this.modelRoot = modelRoot;

    // Enhance PBR concrete response under studio IBL & directional lights
    modelRoot.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial) {
          m.envMapIntensity = 0.9;
          m.roughness = Math.min(m.roughness, 0.8);
          m.needsUpdate = true;
        }
      }
    });

    // Center model based on node translations (reliable even while scale=0.0001 at t=0)
    const box = new Box3();
    const temp = new Vector3();
    modelRoot.updateMatrixWorld(true);
    let minY = Infinity;
    modelRoot.traverse((obj) => {
      if (obj === modelRoot) return;
      obj.getWorldPosition(temp);
      if (Number.isFinite(temp.x) && Number.isFinite(temp.y) && Number.isFinite(temp.z)) {
        box.expandByPoint(temp);
        if (temp.y < minY) minY = temp.y;
      }
    });

    if (!box.isEmpty()) {
      const centerX = (box.min.x + box.max.x) * 0.5;
      const centerZ = (box.min.z + box.max.z) * 0.5;
      modelRoot.position.set(-centerX, -minY + 0.5, -centerZ);
    }

    this.pivot.add(modelRoot);

    const mixer = new AnimationMixer(modelRoot);
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip);
      action.loop = LoopOnce;
      action.clampWhenFinished = true;
      action.play();
    }
    this.mixer = mixer;

    // Immediately snap camera and animation to the current scroll progress
    this.smoothedProgress = this.scrollState.progress;
    this.sampleStops(this.smoothedProgress);
    this.camera.position.copy(this.targetPos);
    this.currentLook.copy(this.targetLook);
    this.camera.lookAt(this.currentLook);
    this.pivot.rotation.y = this.targetRotY;
    this.applyAnimation(this.smoothedProgress);
    this.initialized = true;
  }

  private sampleStops(progress: number): void {
    const p = clamp01(progress);
    const stops = this.camera.aspect < 0.85 ? MOBILE_STOPS : DESKTOP_STOPS;
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (!first || !last) return;

    let a: CameraStop = first;
    let b: CameraStop = last;

    for (let i = 0; i < stops.length - 1; i++) {
      const s0 = stops[i];
      const s1 = stops[i + 1];
      if (!s0 || !s1) continue;
      if (p >= s0.progress && p <= s1.progress) {
        a = s0;
        b = s1;
        break;
      }
    }

    const span = Math.max(0.0001, b.progress - a.progress);
    const localT = clamp01((p - a.progress) / span);
    const smoothT = localT * localT * (3 - 2 * localT);

    this.targetPos.set(
      MathUtils.lerp(a.camX, b.camX, smoothT),
      MathUtils.lerp(a.camY, b.camY, smoothT),
      MathUtils.lerp(a.camZ, b.camZ, smoothT),
    );
    this.targetLook.set(
      MathUtils.lerp(a.lookX, b.lookX, smoothT),
      MathUtils.lerp(a.lookY, b.lookY, smoothT),
      MathUtils.lerp(a.lookZ, b.lookZ, smoothT),
    );
    this.targetRotY = MathUtils.lerp(a.rotY, b.rotY, smoothT);
  }

  private applyAnimation(progress: number): void {
    if (!this.mixer) return;
    // Start slightly built (0.14) so structural foundation/columns are already visible behind Mirco on load,
    // and build all the way to 100% as the user scrolls through the story chapters.
    const mapped = clamp01(0.14 + progress * 0.86);
    const time = MathUtils.lerp(MIN_TIME, MAX_TIME, mapped);
    this.mixer.setTime(time);
  }

  update(dt: number, elapsed: number): void {
    if (!this.initialized || this.disposed) return;

    const lambda = 6;
    this.smoothedProgress = MathUtils.damp(
      this.smoothedProgress,
      this.scrollState.progress,
      lambda,
      dt,
    );

    this.sampleStops(this.smoothedProgress);

    // Subtle breathing motion on desktop to keep engineering scene alive without competing with scroll
    const drift = Math.sin(elapsed * 0.25) * 0.04;
    this.pivot.rotation.y = MathUtils.damp(
      this.pivot.rotation.y,
      this.targetRotY + drift,
      lambda,
      dt,
    );

    this.camera.position.x = MathUtils.damp(this.camera.position.x, this.targetPos.x, lambda, dt);
    this.camera.position.y = MathUtils.damp(this.camera.position.y, this.targetPos.y, lambda, dt);
    this.camera.position.z = MathUtils.damp(this.camera.position.z, this.targetPos.z, lambda, dt);

    this.currentLook.x = MathUtils.damp(this.currentLook.x, this.targetLook.x, lambda, dt);
    this.currentLook.y = MathUtils.damp(this.currentLook.y, this.targetLook.y, lambda, dt);
    this.currentLook.z = MathUtils.damp(this.currentLook.z, this.targetLook.z, lambda, dt);
    this.camera.lookAt(this.currentLook);

    this.applyAnimation(this.smoothedProgress);
  }

  /** Instant sync used for on-demand low-tier rendering. */
  snapToScroll(): void {
    if (!this.initialized || this.disposed) return;
    this.smoothedProgress = this.scrollState.progress;
    this.sampleStops(this.smoothedProgress);
    this.camera.position.copy(this.targetPos);
    this.currentLook.copy(this.targetLook);
    this.camera.lookAt(this.currentLook);
    this.pivot.rotation.y = this.targetRotY;
    this.applyAnimation(this.smoothedProgress);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.mixer && this.modelRoot) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.modelRoot);
    }
    this.mixer = null;
    this.modelRoot = null;
    disposeObject(this.root);
    this.scene.remove(this.root);
    this.scene.fog = null;
    this.scene.environment = null;
    this.envTarget.dispose();
  }
}
