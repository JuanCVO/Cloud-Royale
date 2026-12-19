import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ActiveGraphicsApi, GraphicsEnginePreference } from '../../shared/types';
import {
  detectGraphicsCapabilitiesSync,
  probeWebGpuAdapterSupport,
  resolvePreferredEngine,
} from './AdaptiveGraphicsEngine';

export interface RendererBuildResult {
  renderer: THREE.WebGLRenderer;
  api: ActiveGraphicsApi;
}

/**
 * Creates a hardware-accelerated Three.js renderer:
 * - Attempts Three.js WebGPURenderer (three/webgpu) when preferred & verified on hardware GPU
 * - Falls back automatically and transparently to WebGL 2 (THREE.WebGLRenderer)
 * - Configures sRGB color pipeline, ACESFilmic tone mapping, high-performance GPU preference,
 *   and software-WebGL cost guards without altering scene content.
 */
export async function createAdaptiveThreeRenderer(params: {
  canvas: HTMLCanvasElement;
  enginePref: GraphicsEnginePreference;
  antialias: boolean;
  shadowsEnabled: boolean;
  pixelRatio: number;
  onApiResolved?: (api: ActiveGraphicsApi) => void;
}): Promise<THREE.WebGLRenderer> {
  const caps = detectGraphicsCapabilitiesSync();
  const webGpuOk =
    !caps.isSoftwareGl && params.enginePref !== 'webgl2'
      ? await probeWebGpuAdapterSupport()
      : false;
  const targetEngine = resolvePreferredEngine(params.enginePref, webGpuOk, caps.isSoftwareGl);

  if (targetEngine === 'webgpu') {
    try {
      // Dynamic import so WebGPU code never breaks WebGL2-only browsers
      const webgpuMod = (await import('three/webgpu')) as unknown as {
        WebGPURenderer?: new (opts: Record<string, unknown>) => THREE.WebGLRenderer & {
          init: () => Promise<void>;
        };
      };
      if (webgpuMod.WebGPURenderer) {
        const gpuRenderer = new webgpuMod.WebGPURenderer({
          canvas: params.canvas,
          antialias: params.antialias && !caps.isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        });
        await gpuRenderer.init();
        gpuRenderer.outputColorSpace = THREE.SRGBColorSpace;
        gpuRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        gpuRenderer.toneMappingExposure = 1.08;
        gpuRenderer.setPixelRatio(params.pixelRatio);
        if (gpuRenderer.shadowMap) {
          gpuRenderer.shadowMap.enabled = params.shadowsEnabled && !caps.isSoftwareGl;
          gpuRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        params.onApiResolved?.('WebGPU');
        return gpuRenderer;
      }
    } catch {
      // Automatic fallback to stable WebGL 2 below
    }
  }

  const glRenderer = new THREE.WebGLRenderer({
    canvas: params.canvas,
    antialias: params.antialias && !caps.isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  glRenderer.outputColorSpace = THREE.SRGBColorSpace;
  glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  glRenderer.toneMappingExposure = 1.08;
  glRenderer.setPixelRatio(params.pixelRatio);
  glRenderer.shadowMap.enabled = params.shadowsEnabled && !caps.isSoftwareGl;
  glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  params.onApiResolved?.('WebGL 2');
  return glRenderer;
}

/**
 * Generates zero-dependency procedural studio PBR environment reflections via RoomEnvironment.
 * Safe for both WebGL2 and WebGPU renderers.
 */
export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): () => void {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();
    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  } catch {
    return () => {};
  }
}

/**
 * WebGL2 fence-sync pacing helper for software WebGL (SwiftShader / llvmpipe).
 * Waits for the CPU draw pass to finish and yields 80ms so UI clicks & screenshots never starve.
 */
export function scheduleAfterSoftwareDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void
): () => void {
  let timerId = 0;
  let cancelled = false;

  try {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!cancelled) cb();
          }, 80);
        }
      };
      timerId = window.setTimeout(poll, 8);
      return () => {
        cancelled = true;
        window.clearTimeout(timerId);
      };
    }
  } catch {
    // Fallback below if context lacks fenceSync
  }

  timerId = window.setTimeout(() => {
    if (!cancelled) cb();
  }, 90);
  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
  };
}
