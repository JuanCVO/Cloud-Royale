import { DEFAULT_FOV, type ViewMode } from '../game3d/cameraControls';
import { create } from 'zustand';
import type {
  ActiveQuestion,
  CoreAbilityId,
  GraphicsPreferences,
  KillFeedItem,
  MatchFinishedPayload,
  MatchMode,
  PerformanceTelemetry,
  PlayerSnapshot,
  QuestionAnswerResult,
  RegionId,
  RoomStatePayload,
  StormState,
} from '../../shared/types';
import { COSMETIC_SKINS } from '../../shared/rules';

export type AppScreen =
  | 'title'
  | 'lobby'
  | 'loading'
  | 'arena'
  | 'results'
  | 'leaderboard'
  | 'profile'
  | 'training_setup';

export interface AuthUser {
  id: string;
  username: string;
  skinId: string;
  authProvider: 'guest-session' | 'amazon-cognito';
}

export interface HudSnapshot {
  elapsedSec: number;
  aliveCount: number;
  totalPlayers: number;
  regionName: string;
  regionId: RegionId;
  regionAccent: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  maxEnergy: number;
  kills: number;
  score: number;
  alive: boolean;
  cooldowns: Record<CoreAbilityId, number>;
  serverTime: number;
  storm: StormState | null;
  rivalAngle: number | null;
  rivalDistance: number | null;
  duelReadyAt: number;
  outsideStorm: boolean;
  spectatingName: string | null;
  mode: MatchMode;
  roomCode: string;
  latencyMs: number;
}

export interface SettingsState {
  graphics: GraphicsPreferences;
  volume: number;
  muted: boolean;
  cameraZoom: number;
  cameraMode: ViewMode;
  fieldOfView: number;
  lookSensitivity: number;
  cameraMotion: boolean;
}

const SETTINGS_STORAGE_KEY = 'cloud_royale_ui_prefs_v2';

export const DEFAULT_GRAPHICS_PREFERENCES: GraphicsPreferences = {
  engine: 'auto',
  quality: 'auto',
  resolutionScale: 1.0,
  shadows: true,
  particles: true,
  antialias: true,
  postProcessing: false,
  fpsLimit: 0,
  showFpsCounter: false,
  showPerfStats: false,
};

function loadSettings(): SettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SettingsState>;
      const g = (parsed.graphics || {}) as Partial<GraphicsPreferences>;
      const engine =
        g.engine === 'webgpu' || g.engine === 'webgl2' || g.engine === 'auto'
          ? g.engine
          : 'auto';
      const quality =
        g.quality === 'auto' ||
        g.quality === 'low' ||
        g.quality === 'medium' ||
        g.quality === 'high' ||
        g.quality === 'ultra'
          ? g.quality
          : 'auto';
      const fpsLimit =
        g.fpsLimit === 30 ||
        g.fpsLimit === 60 ||
        g.fpsLimit === 120 ||
        g.fpsLimit === 144 ||
        g.fpsLimit === 180 ||
        g.fpsLimit === 0
          ? g.fpsLimit
          : 0;

      return {
        graphics: {
          engine,
          quality,
          resolutionScale:
            typeof g.resolutionScale === 'number'
              ? Math.max(0.55, Math.min(1.0, g.resolutionScale))
              : 1.0,
          shadows: typeof g.shadows === 'boolean' ? g.shadows : true,
          particles: typeof g.particles === 'boolean' ? g.particles : true,
          antialias: typeof g.antialias === 'boolean' ? g.antialias : true,
          postProcessing: typeof g.postProcessing === 'boolean' ? g.postProcessing : false,
          fpsLimit,
          showFpsCounter: Boolean(g.showFpsCounter),
          showPerfStats: Boolean(g.showPerfStats),
        },
        volume: typeof parsed.volume === 'number' ? parsed.volume : 0.55,
        muted: Boolean(parsed.muted),
        cameraMode: parsed.cameraMode === 'tactical' ? 'tactical' : 'first',
        fieldOfView: typeof parsed.fieldOfView === 'number' ? Math.max(60, Math.min(90, parsed.fieldOfView)) : DEFAULT_FOV,
        lookSensitivity: typeof parsed.lookSensitivity === 'number' ? Math.max(0.3, Math.min(2, parsed.lookSensitivity)) : 1,
        cameraMotion: parsed.cameraMotion !== false,
        cameraZoom: typeof parsed.cameraZoom === 'number' ? parsed.cameraZoom : 1.0,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    graphics: { ...DEFAULT_GRAPHICS_PREFERENCES },
    volume: 0.55,
    muted: false,
    cameraMode: 'first',
    fieldOfView: DEFAULT_FOV,
    lookSensitivity: 1,
    cameraMotion: true,
    cameraZoom: 1.0,
  };
}

function saveSettings(s: SettingsState) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors
  }
}

interface GameStore {
  screen: AppScreen;
  // Session token kept strictly in JS memory (never localStorage) for security
  authToken: string | null;
  user: AuthUser | null;
  selectedSkinId: string;
  socketConnected: boolean;

  // Room & Match
  roomState: RoomStatePayload | null;
  /** Tema que escribió el anfitrión; se muestra mientras la sala está en `preparing`. */
  hostTopicDraft: string;
  matchResult: MatchFinishedPayload | null;
  hud: HudSnapshot;
  mouseLocked: boolean;
  killFeed: KillFeedItem[];
  toastMessage: { text: string; tone: 'info' | 'warn' | 'error' } | null;

  // Optional 3D Performance Telemetry (real measurements only)
  perfTelemetry: PerformanceTelemetry | null;

  // Interactive overlays
  activeQuestion: ActiveQuestion | null;
  lastAnswerResult: QuestionAnswerResult | null;
  settingsOpen: boolean;
  pauseOpen: boolean;
  settings: SettingsState;

  // Actions
  setScreen: (screen: AppScreen) => void;
  setAuth: (token: string, user: AuthUser) => void;
  setSelectedSkinId: (skinId: string) => void;
  setSocketConnected: (connected: boolean) => void;
  setRoomState: (room: RoomStatePayload | null) => void;
  setHostTopicDraft: (topic: string) => void;
  setMatchResult: (res: MatchFinishedPayload | null) => void;
  updateHud: (partial: Partial<HudSnapshot>) => void;
  setPerfTelemetry: (telemetry: PerformanceTelemetry) => void;
  pushKillFeed: (item: KillFeedItem) => void;
  clearKillFeed: () => void;
  setToast: (text: string, tone?: 'info' | 'warn' | 'error') => void;
  clearToast: () => void;
  setActiveQuestion: (q: ActiveQuestion | null) => void;
  setLastAnswerResult: (res: QuestionAnswerResult | null) => void;
  setSettingsOpen: (open: boolean) => void;
  setPauseOpen: (open: boolean) => void;
  updateSettings: (partial: Partial<SettingsState>) => void;
  updateGraphicsPreferences: (partial: Partial<GraphicsPreferences>) => void;
  resetMatchUi: () => void;
}

const initialHud: HudSnapshot = {
  elapsedSec: 0,
  aliveCount: 0,
  totalPlayers: 0,
  regionName: 'CLOUD NEXUS',
  regionId: 'cloud_nexus',
  regionAccent: '#38BDF8',
  hp: 100,
  maxHp: 100,
  shield: 0,
  maxShield: 50,
  energy: 20,
  maxEnergy: 100,
  kills: 0,
  score: 0,
  alive: true,
  cooldowns: {
    shield_protection: 0,
    cloudfront_dash: 0,
  },
  serverTime: 0,
  storm: null,
  rivalAngle: null,
  rivalDistance: null,
  duelReadyAt: 0,
  outsideStorm: false,
  spectatingName: null,
  mode: 'training',
  roomCode: '',
  latencyMs: 0,
};

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'title',
  authToken: null,
  user: null,
  selectedSkinId: COSMETIC_SKINS[0].id,
  socketConnected: false,
  roomState: null,
  hostTopicDraft: '',
  matchResult: null,
  hud: initialHud, mouseLocked: false,
  killFeed: [],
  toastMessage: null,
  perfTelemetry: null,
  activeQuestion: null,
  lastAnswerResult: null,
  settingsOpen: false,
  pauseOpen: false,
  settings: loadSettings(),

  setScreen: (screen) => {
    const bodyState =
      screen === 'arena'
        ? get().pauseOpen
          ? 'paused'
          : 'playing'
        : screen === 'results'
          ? 'gameover'
          : 'title';
    if (typeof document !== 'undefined') {
      document.body.dataset.state = bodyState;
    }
    set({ screen });
  },

  setAuth: (token, user) => set({ authToken: token, user, selectedSkinId: user.skinId }),

  setSelectedSkinId: (skinId) =>
    set((state) => ({
      selectedSkinId: skinId,
      user: state.user ? { ...state.user, skinId } : null,
    })),

  setSocketConnected: (connected) => set({ socketConnected: connected }),
  setRoomState: (roomState) =>
    set(roomState ? { roomState } : { roomState: null, hostTopicDraft: '' }),
  setHostTopicDraft: (hostTopicDraft) => set({ hostTopicDraft }),
  setMatchResult: (matchResult) => set({ matchResult }),

  updateHud: (partial) =>
    set((state) => ({
      hud: { ...state.hud, ...partial },
    })),

  setPerfTelemetry: (perfTelemetry) => set({ perfTelemetry }),

  pushKillFeed: (item) =>
    set((state) => ({
      killFeed: [item, ...state.killFeed].slice(0, 5),
    })),

  clearKillFeed: () => set({ killFeed: [] }),

  setToast: (text, tone = 'info') => set({ toastMessage: { text, tone } }),
  clearToast: () => set({ toastMessage: null }),

  setActiveQuestion: (activeQuestion) =>
    set({ activeQuestion, lastAnswerResult: null }),

  setLastAnswerResult: (lastAnswerResult) => set({ lastAnswerResult }),

  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),

  setPauseOpen: (pauseOpen) => {
    if (typeof document !== 'undefined' && get().screen === 'arena') {
      document.body.dataset.state = pauseOpen ? 'paused' : 'playing';
    }
    set({ pauseOpen });
  },

  updateSettings: (partial) =>
    set((state) => {
      const next = { ...state.settings, ...partial };
      saveSettings(next);
      return { settings: next };
    }),

  updateGraphicsPreferences: (partial) =>
    set((state) => {
      const next: SettingsState = {
        ...state.settings,
        graphics: { ...state.settings.graphics, ...partial },
      };
      saveSettings(next);
      return { settings: next };
    }),

  resetMatchUi: () =>
    set({
      hud: initialHud, mouseLocked: false,
      killFeed: [],
      activeQuestion: null,
      lastAnswerResult: null,
      pauseOpen: false,
      matchResult: null,
    }),
}));

// Non-React high-frequency tick bus so Three.js Arena3DCanvas & Minimap update without React re-renders
type TickListener = (
  tick: import('../../shared/types').MatchTickPayload,
  localPlayer: PlayerSnapshot | null
) => void;
const tickListeners = new Set<TickListener>();

export function subscribeMatchTicks(fn: TickListener): () => void {
  tickListeners.add(fn);
  return () => tickListeners.delete(fn);
}

export function dispatchMatchTick(
  tick: import('../../shared/types').MatchTickPayload,
  localPlayer: PlayerSnapshot | null
): void {
  for (const fn of tickListeners) {
    fn(tick, localPlayer);
  }
}

export function toggleCamera() {
  const { settings, updateSettings } = useGameStore.getState();
  updateSettings({ cameraMode: settings.cameraMode === 'first' ? 'tactical' : 'first' });
}
