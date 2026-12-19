import { io, type Socket } from 'socket.io-client';
import type {
  ActiveQuestion,
  CoreAbilityId,
  KillFeedItem,
  MatchFinishedPayload,
  MatchMode,
  MatchTickPayload,
  QuestionAnswerResult,
  RoomStatePayload,
} from '../../shared/types';
import { getRegionAt } from '../../shared/mapData';
import { isOutsideStorm } from '../../shared/rules';
import { dispatchMatchTick, useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || '').replace(/\/+$/, '') || API_BASE || undefined;

let socket: Socket | null = null;
let lastHudSyncAt = 0;
let measuredRttMs = 12;
let rttTimer: ReturnType<typeof setInterval> | null = null;

export function getApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export async function authenticateGuest(
  username: string,
  skinId: string
): Promise<{ token: string; playerId: string; username: string; skinId: string }> {
  const { authToken, user } = useGameStore.getState();
  if (authToken && user?.username === username && socket?.connected) {
    return { token: authToken, playerId: user.id, username, skinId };
  }
  const res = await fetch(getApiUrl('/api/auth/guest'), {
    signal: AbortSignal.timeout(8000),
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, skinId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Error al registrar jugador.');
  }
  useGameStore.getState().setAuth(data.token, data.player);
  connectSocket(data.token);
  return {
    token: data.token,
    playerId: data.player.id,
    username: data.player.username,
    skinId: data.player.skinId,
  };
}

export function connectSocket(token: string): Socket {
  if (rttTimer) {
    clearInterval(rttTimer);
    rttTimer = null;
  }
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 600,
  });

  const measureRtt = () => {
    if (!socket || !socket.connected) return;
    const startedAt = performance.now();
    socket.emit('ping:rtt', () => {
      measuredRttMs = Math.max(1, Math.min(999, Math.round(performance.now() - startedAt)));
    });
  };

  let reconnecting = false;
  socket.on('connect', () => {
    const state = useGameStore.getState();
    if (reconnecting && state.roomState && (state.screen === 'lobby' || state.screen === 'arena')) {
      void emitJoinRoom(state.roomState.roomCode, state.selectedSkinId).then(result => {
        if (result.ok) return;
        state.resetMatchUi();
        state.setRoomState(null);
        state.setScreen('title');
        state.setToast(result.error ?? 'La sala ya cerró.', 'warn');
      });
    }
    reconnecting = true;
    useGameStore.getState().setSocketConnected(true);
    measureRtt();
    if (rttTimer) clearInterval(rttTimer);
    rttTimer = setInterval(measureRtt, 3000);
  });

  socket.on('disconnect', () => {
    useGameStore.getState().setSocketConnected(false);
    if (rttTimer) {
      clearInterval(rttTimer);
      rttTimer = null;
    }
  });

  socket.on('room:state', (room: RoomStatePayload) => {
    const store = useGameStore.getState();
    store.setRoomState(room);
    if (room.mode === 'competitive' && (room.status === 'waiting' || room.status === 'countdown')) {
      if (store.screen !== 'arena' && store.screen !== 'results') {
        store.setScreen('lobby');
      }
    }
  });

  socket.on('match:started', () => {
    const store = useGameStore.getState();
    lastHudSyncAt = -Infinity;
    store.resetMatchUi();
    store.setScreen('arena');
  });

  socket.on('match:tick', (tick: MatchTickPayload) => {
    const store = useGameStore.getState();
    const myId = store.user?.id;
    const localPlayer = tick.players.find((p) => p.id === myId) || null;

    // Push the full tick to the renderer and minimap.
    dispatchMatchTick(tick, localPlayer);

    // 2. Throttle React HUD updates to ~6 Hz (every 150ms) to keep 60 FPS silky smooth
    const now = performance.now();
    if (now - lastHudSyncAt >= 150) {
      lastHudSyncAt = now;
      const refPlayer = localPlayer || tick.players.find((p) => p.alive) || tick.players[0];
      if (refPlayer) {
        const region = getRegionAt(refPlayer.x, refPlayer.y);
        const outsideStorm = localPlayer
          ? localPlayer.alive && isOutsideStorm(localPlayer.x, localPlayer.y, tick.storm)
          : false;
        const latencyMs = measuredRttMs;

        const rivals = localPlayer ? tick.players.filter(p => p.alive && p !== localPlayer && !p.dueling) : [];
        const distance = (p: typeof refPlayer) => Math.hypot(p.x - refPlayer.x, p.y - refPlayer.y);
        const nearest = rivals.sort((a, b) => distance(a) - distance(b))[0];
        store.updateHud({
          rivalAngle: nearest ? Math.atan2(nearest.y - refPlayer.y, nearest.x - refPlayer.x) : null,
          rivalDistance: nearest ? Math.round(distance(nearest) / 20) : null,
          duelReadyAt: localPlayer?.duelReadyAt ?? 0,
          elapsedSec: tick.elapsedSec,
          aliveCount: tick.aliveCount,
          totalPlayers: tick.totalPlayers,
          regionName: region.name,
          regionId: region.id,
          regionAccent: region.colorHex,
          hp: localPlayer ? localPlayer.hp : 0,
          maxHp: localPlayer ? localPlayer.maxHp : 100,
          shield: localPlayer ? localPlayer.shield : 0,
          maxShield: localPlayer ? localPlayer.maxShield : 50,
          energy: localPlayer ? localPlayer.energy : 0,
          maxEnergy: localPlayer ? localPlayer.maxEnergy : 100,
          kills: localPlayer ? localPlayer.kills : 0,
          score: localPlayer ? localPlayer.score : 0,
          alive: localPlayer ? localPlayer.alive : false,
          cooldowns: localPlayer ? localPlayer.cooldowns : store.hud.cooldowns,
          serverTime: tick.serverTime,
          storm: tick.storm,
          outsideStorm,
          mode: tick.mode,
          roomCode: tick.roomCode,
          latencyMs,
        });
      }
    }
  });

  socket.on('match:kill', (item: KillFeedItem) => {
    useGameStore.getState().pushKillFeed(item);
    soundEngine.play('kill');
  });

  const showQuestion = (question: ActiveQuestion) => {
    soundEngine.play('interact');
    const state = useGameStore.getState();
    state.setPauseOpen(false);
    state.setSettingsOpen(false);
    state.clearToast();
    state.setActiveQuestion(question);
  };
  socket.on('duel:question', showQuestion);
  socket.on('chest:question', showQuestion);

  socket.on('duel:miss', (attemptId: string) => {
    const state = useGameStore.getState();
    if (state.activeQuestion?.kind === 'duel' && state.activeQuestion.attemptId === attemptId) {
      state.setActiveQuestion({ ...state.activeQuestion, answered: true });
      soundEngine.play('wrong');
    }
  });

  const showResult = (result: QuestionAnswerResult) => {
    const state = useGameStore.getState();
    if (state.activeQuestion?.attemptId !== result.attemptId) return;
    if (result.outcome === 'skipped') return state.setActiveQuestion(null);
    soundEngine.play(result.outcome === 'opened' ? 'crystal' : result.outcome === 'won' ? 'correct' : 'wrong');
    state.setLastAnswerResult(result);
  };
  socket.on('duel:result', showResult);
  socket.on('chest:result', showResult);

  socket.on('match:finished', (result: MatchFinishedPayload) => {
    const store = useGameStore.getState();
    store.setSettingsOpen(false);
    store.setPauseOpen(false);
    store.setMatchResult(result);
    // Keep the last resolved duel visible on the results screen.
    useGameStore.setState({ activeQuestion: null });
    if (result.winnerId === store.user?.id) {
      soundEngine.play('victory');
    }
    store.setScreen('results');
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

type RoomReply = { ok: boolean; roomCode?: string; error?: string };

async function roomRequest(event: string, payload: object): Promise<RoomReply> {
  if (!socket) return { ok: false, error: 'No se pudo abrir la sala. Vuelve a intentarlo.' };
  try {
    // Socket.IO queues the request until the handshake finishes.
    return await socket.timeout(8000).emitWithAck(event, payload);
  } catch {
    return { ok: false, error: 'El servidor tardó demasiado. Vuelve a intentarlo.' };
  }
}

export function emitCreateRoom(params: { mode: MatchMode; botCount?: number; skinId: string; topic?: string }) {
  return roomRequest('room:create', params);
}

export function emitQuickPlay(skinId: string) {
  return roomRequest('room:quick_play', { skinId });
}

export function emitJoinRoom(roomCode: string, skinId: string) {
  return roomRequest('room:join', { roomCode, skinId });
}

export function emitRoomReady(ready: boolean): void {
  socket?.emit('room:ready', { ready });
}

export function emitRoomSkin(skinId: string): void {
  socket?.emit('room:skin', { skinId });
}

export function emitRoomStart() {
  return roomRequest('room:start', {});
}

export function emitLeaveRoom(): void {
  if (socket?.connected) socket.emit('room:leave');
  useGameStore.getState().setRoomState(null);
}

export function emitPlayerInput(dx: number, dy: number, aimAngle: number): void {
  socket?.volatile.emit('player:input', { dx, dy, aimAngle });
}

export function emitAbilityUse(abilityId: CoreAbilityId, aimAngle: number): void {
  socket?.emit('ability:use', { abilityId, aimAngle });
}

export function emitSubmitAnswer(q: ActiveQuestion, answer: string): void {
  socket?.emit(q.kind === 'chest' ? 'chest:answer' : 'duel:answer', { attemptId: q.attemptId, answer });
}
