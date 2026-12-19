import type {
  ActiveGraphicsApi,
  GraphicsEnginePreference,
  GraphicsPreferences,
  GraphicsQuality,
  PerformanceTelemetry,
  ResolvedGraphicsTier,
} from '../../shared/types';

export interface GraphicsCapabilities {
  webGpuAvailable: boolean;
  webGl2Available: boolean;
  isSoftwareGl: boolean;
  rendererString: string | null;
  maxTextureSize: number;
  maxAnisotropy: number;
  devicePixelRatio: number;
  recommendedTier: ResolvedGraphicsTier;
}

export interface ActiveRenderProfile {
  tier: ResolvedGraphicsTier;
  pixelRatio: number;
  resolutionScale: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  maxParticles: number;
  antialias: boolean;
  postProcessing: boolean;
  lodDistanceMultiplier: number;
}

let cachedCapabilities: GraphicsCapabilities | null = null;

/**
 * Synchronous WebGL 2 & software-renderer capability probe.
 * Reads renderer string strictly for rendering cost (never alters game rules, scene content, or UI).
 */
export function detectGraphicsCapabilitiesSync(): GraphicsCapabilities {
  if (cachedCapabilities) return cachedCapabilities;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const webGpuAvailable =
    typeof navigator !== 'undefined' && typeof (navigator as Navigator & { gpu?: unknown }).gpu !== 'undefined';

  let webGl2Available = false;
  let isSoftwareGl = false;
  let rendererString: string | null = null;
  let maxTextureSize = 4096;
  let maxAnisotropy = 4;

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });

    if (gl) {
      webGl2Available = true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const rawRenderer = String(gl.getParameter(param) || '');
      rendererString = rawRenderer.trim() || null;
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rawRenderer);
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;

      const anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (anisoExt) {
        maxAnisotropy = Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 4;
      }

      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } else {
      isSoftwareGl = true;
    }
  }

  let recommendedTier: ResolvedGraphicsTier = 'high';
  if (isSoftwareGl || maxTextureSize <= 2048) {
    recommendedTier = 'low';
  } else if (
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4)
  ) {
    recommendedTier = 'medium';
  } else if (maxTextureSize >= 8192 && dpr <= 2) {
    recommendedTier = 'high';
  }

  cachedCapabilities = {
    webGpuAvailable,
    webGl2Available,
    isSoftwareGl,
    rendererString,
    maxTextureSize,
    maxAnisotropy,
    devicePixelRatio: Math.min(dpr, 2),
    recommendedTier,
  };

  return cachedCapabilities;
}

/**
 * Asynchronous WebGPU adapter verification using feature detection (never relying solely on GPU name).
 */
export async function probeWebGpuAdapterSupport(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const gpu = (navigator as Navigator & {
    gpu?: { requestAdapter: (opts?: { powerPreference?: string }) => Promise<unknown | null> };
  }).gpu;
  if (!gpu || typeof gpu.requestAdapter !== 'function') return false;

  try {
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
    return Boolean(adapter);
  } catch {
    return false;
  }
}

export function resolveEffectiveTier(
  quality: GraphicsQuality,
  caps: GraphicsCapabilities,
  drsStep: number
): ResolvedGraphicsTier {
  const tiers: ResolvedGraphicsTier[] = ['low', 'medium', 'high', 'ultra'];
  const baseTier: ResolvedGraphicsTier = quality === 'auto' ? caps.recommendedTier : quality;
  if (quality !== 'auto') return baseTier;
  const baseIdx = tiers.indexOf(baseTier);
  const adjusted = Math.max(0, Math.min(tiers.length - 1, baseIdx - drsStep));
  return tiers[adjusted];
}

export function buildRenderProfile(
  prefs: GraphicsPreferences,
  caps: GraphicsCapabilities,
  drsScale: number,
  drsTierDrop: number
): ActiveRenderProfile {
  const tier = resolveEffectiveTier(prefs.quality, caps, drsTierDrop);

  const tierShadowSize: Record<ResolvedGraphicsTier, 512 | 1024 | 2048> = {
    low: 512,
    medium: 1024,
    high: 1024,
    ultra: 2048,
  };

  const tierParticles: Record<ResolvedGraphicsTier, number> = {
    low: 48,
    medium: 120,
    high: 220,
    ultra: 360,
  };

  const tierLodMult: Record<ResolvedGraphicsTier, number> = {
    low: 0.72,
    medium: 0.9,
    high: 1.0,
    ultra: 1.25,
  };

  const userResScale = Math.max(0.55, Math.min(1.0, prefs.resolutionScale));
  const combinedScale =
    prefs.quality === 'auto'
      ? Math.max(0.55, Math.min(1.0, userResScale * drsScale))
      : userResScale;

  // Software WebGL caps DPR at 1.0 and skips shadows/AA/post-processing for smooth rendering
  const baseDpr = caps.isSoftwareGl ? 1 : Math.min(caps.devicePixelRatio, tier === 'ultra' ? 2 : 1.75);
  const pixelRatio = Math.max(0.55, Number((baseDpr * combinedScale).toFixed(2)));

  return {
    tier,
    pixelRatio,
    resolutionScale: Number(combinedScale.toFixed(2)),
    shadowsEnabled: !caps.isSoftwareGl && prefs.shadows && tier !== 'low',
    shadowMapSize: tierShadowSize[tier],
    maxParticles: prefs.particles ? tierParticles[tier] : 0,
    antialias: !caps.isSoftwareGl && prefs.antialias && tier !== 'low',
    postProcessing: !caps.isSoftwareGl && prefs.postProcessing && (tier === 'high' || tier === 'ultra'),
    lodDistanceMultiplier: tierLodMult[tier],
  };
}

/**
 * AdaptiveGraphicsEngine:
 * - Tracks rolling FPS & frame times without allocating objects in the hot loop
 * - Performs Dynamic Resolution Scaling (DRS) with hysteresis stabilization window
 * - Publishes throttled real performance telemetry snapshots for the optional diagnostic HUD
 */
export class AdaptiveGraphicsEngine {
  public readonly capabilities: GraphicsCapabilities;
  public activeApi: ActiveGraphicsApi = 'WebGL 2';

  private frameTimesMs: Float32Array;
  private sampleIndex = 0;
  private sampleCount = 0;
  private lastSampleAt = 0;
  private lastDrsChangeAt = 0;
  private drsScale = 1.0;
  private drsTierDrop = 0;

  private lastFps = 60;
  private avgFps = 60;
  private lastFrameMs = 16.6;

  constructor() {
    this.capabilities = detectGraphicsCapabilitiesSync();
    this.frameTimesMs = new Float32Array(60);
  }

  public setActiveApi(api: ActiveGraphicsApi) {
    this.activeApi = api;
  }

  public recordFrame(deltaSec: number, nowMs: number, prefs: GraphicsPreferences): {
    drsChanged: boolean;
    profile: ActiveRenderProfile;
  } {
    const dtMs = Math.max(1, Math.min(250, deltaSec * 1000));
    this.lastFrameMs = dtMs;
    this.frameTimesMs[this.sampleIndex] = dtMs;
    this.sampleIndex = (this.sampleIndex + 1) % this.frameTimesMs.length;
    if (this.sampleCount < this.frameTimesMs.length) this.sampleCount += 1;

    // Instantaneous & rolling average FPS
    this.lastFps = Math.round(1000 / dtMs);
    let sum = 0;
    for (let i = 0; i < this.sampleCount; i++) {
      sum += this.frameTimesMs[i];
    }
    const meanMs = sum / Math.max(1, this.sampleCount);
    this.avgFps = Math.round(1000 / Math.max(1, meanMs));

    let drsChanged = false;
    // Dynamic Resolution Scaling with 2.8s stabilization hysteresis (never runs on software GL)
    if (
      !this.capabilities.isSoftwareGl &&
      prefs.quality === 'auto' &&
      this.sampleCount >= 30 &&
      nowMs - this.lastDrsChangeAt >= 2800
    ) {
      const targetFps = prefs.fpsLimit > 0 ? Math.min(60, prefs.fpsLimit) : 60;
      if (this.avgFps < targetFps * 0.72) {
        // Sustained performance drop -> step down resolution first, then tier
        if (this.drsScale > 0.65) {
          this.drsScale = Math.max(0.6, Number((this.drsScale - 0.1).toFixed(2)));
          drsChanged = true;
          this.lastDrsChangeAt = nowMs;
        } else if (this.drsTierDrop < 2) {
          this.drsTierDrop += 1;
          drsChanged = true;
          this.lastDrsChangeAt = nowMs;
        }
      } else if (this.avgFps >= targetFps * 0.94) {
        // Sustained recovery -> gradually restore visual quality
        if (this.drsTierDrop > 0) {
          this.drsTierDrop -= 1;
          drsChanged = true;
          this.lastDrsChangeAt = nowMs;
        } else if (this.drsScale < 1.0) {
          this.drsScale = Math.min(1.0, Number((this.drsScale + 0.08).toFixed(2)));
          drsChanged = true;
          this.lastDrsChangeAt = nowMs;
        }
      }
    }

    const profile = buildRenderProfile(prefs, this.capabilities, this.drsScale, this.drsTierDrop);
    return { drsChanged, profile };
  }

  public shouldPublishTelemetry(nowMs: number): boolean {
    if (nowMs - this.lastSampleAt >= 450) {
      this.lastSampleAt = nowMs;
      return true;
    }
    return false;
  }

  public getTelemetry(params: {
    drawCalls: number;
    triangles: number;
    visiblePlayers: number;
    latencyMs: number;
    profile: ActiveRenderProfile;
  }): PerformanceTelemetry {
    return {
      activeApi: this.activeApi,
      webGpuSupported: this.capabilities.webGpuAvailable,
      webGl2Supported: this.capabilities.webGl2Available,
      isSoftwareRenderer: this.capabilities.isSoftwareGl,
      gpuRendererLabel: this.capabilities.rendererString,
      fps: this.lastFps,
      avgFps: this.avgFps,
      frameTimeMs: Number(this.lastFrameMs.toFixed(1)),
      drawCalls: params.drawCalls,
      triangles: params.triangles,
      visiblePlayers: params.visiblePlayers,
      latencyMs: params.latencyMs,
      resolutionScale: params.profile.resolutionScale,
      activeQuality: params.profile.tier,
    };
  }

  public resetDrs() {
    this.drsScale = 1.0;
    this.drsTierDrop = 0;
  }
}

export function resolvePreferredEngine(
  pref: GraphicsEnginePreference,
  webGpuSupported: boolean,
  isSoftwareGl: boolean
): 'webgpu' | 'webgl2' {
  if (isSoftwareGl) return 'webgl2';
  if (pref === 'webgl2') return 'webgl2';
  if (pref === 'webgpu') return webGpuSupported ? 'webgpu' : 'webgl2';
  // Auto mode defaults to WebGL 2 for widest R3F compatibility unless WebGPU adapter is verified
  return webGpuSupported ? 'webgpu' : 'webgl2';
}
