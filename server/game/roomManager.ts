import { SessionResults } from './sessionResults';
import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { clearPath, nextWaypoint, type Point } from './navigation';
import {
  MAP_DATA,
  PLAYER_RADIUS,
  getRegionAt,
  resolveCircleMapCollision,
} from '../../shared/mapData';
import {
  ABILITIES,
  COSMETIC_SKINS, MAX_PLAYERS,
  CRYSTAL_RESPAWN_MS,
  HEAL_STATION_COOLDOWN_MS,
  MAX_SCORE_FROM_QUESTIONS_PER_MATCH,
  PLAYER_BASE_SPEED,
  PLAYER_MAX_ENERGY,
  PLAYER_MAX_HP,
  PLAYER_START_ENERGY,
  PORTAL_COOLDOWN_MS,
  DUEL_DAMAGE, DUEL_RADIUS, DUEL_RECOVERY_MS, CHEST_RADIUS, PLAYER_MAX_SHIELD, chestReward,
  applyDamageWithShield,
  calculateMatchScore,
  computeStormState,
  generateRoomCode,
  getQuestionPoints,
  isOutsideStorm,
  normalizeMoveVector,
  TOPIC_GENERATION_TIMEOUT_MS,
  TOPIC_QUESTIONS_REQUESTED,
  decideTopicOutcome,
  pickTopicQuestion,
} from '../../shared/rules';
import {
  gradeQuestionAnswer,
  selectDuelQuestion,
  toClientQuestion,
} from '../../shared/questionBank';
import type {
  ChestNode, ChestQuestion, ChestResult,
  CombatEffectEvent,
  CoreAbilityId,
  DuelQuestion,
  KillFeedItem,
  MatchFinishedPayload,
  MatchMode,
  MatchPlayerResult,
  MatchTickPayload,
  PlayerSnapshot,
  QuestionAnswerResult,
  QuestionRecord,
  RoomStatePayload,
  RoomStatus,
  RoomTopicStatus,
} from '../../shared/types';
import { persistCompetitiveMatchResult } from '../db/client';
import { logStructured, publishCloudWatchMetric } from '../aws/cloudwatch';
import { createBedrockTopicGenerator, type GenerationResult, type TopicQuestionGenerator } from '../aws/topicQuestionGenerator';
import { SpendLimiter } from './spendLimiter';

interface Attempt {
  id: string;
  question: QuestionRecord;
  startedAt: number;
  expiresAt: number;
}

interface ChestAttempt extends Attempt {
  node: ChestNode;
}

interface Duel extends Attempt {
  pair: [ServerPlayer, ServerPlayer];
  answered: Set<string>;
}

interface ServerPlayer {
  id: string;
  socketId: string | null;
  username: string;
  skinId: string;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  inputX: number;
  inputY: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  maxEnergy: number;
  alive: boolean;
  eliminatedAt: number | null;
  kills: number;
  questionScore: number;
  correctAnswers: number;
  incorrectAnswers: number;
  categoryBreakdown: Record<string, { correct: number; total: number }>;
  askedQuestionIds: Set<string>;
  duel: Duel | null;
  chest: ChestAttempt | null;
  lastChestId: string | null;
  duelReadyAt: number;
  portalCooldownUntil: number;
  cooldowns: Record<CoreAbilityId, number>;
  lastHitAt: number;
  // Bot AI fields
  seeksPlayer: boolean;
  triedRecovery: boolean;
  botNextDecisionAt: number;
  botTargetX: number;
  botTargetY: number;
}

interface GameRoom {
  roomCode: string;
  matchId: string;
  mode: MatchMode;
  status: RoomStatus;
  hostId: string;
  maxPlayers: number;
  countdownSec: number | null;
  startedAt: number | null;
  players: Map<string, ServerPlayer>;
  openedChests: Set<string>;
  crystalRespawns: Map<string, number>;
  healRespawns: Map<string, number>;
  pendingEffects: CombatEffectEvent[];
  attemptsLog: Array<{
    playerId: string;
    questionId: string;
    category: string;
    isCorrect: boolean;
    responseTimeMs: number;
  }>;
  eliminationOrder: string[];
  matchPersisted: boolean;
  topic?: {
    name: string;
    status: RoomTopicStatus;
    questions: QuestionRecord[];
    notice: string | null;
    nameHidden: boolean;
    generationId: string;
    abort: AbortController;
    timeoutTimer?: NodeJS.Timeout;
  };
  countdownTimer?: NodeJS.Timeout;
  tickTimer?: NodeJS.Timeout;
}

const SERVER_TICK_HZ = 20;
const TICK_MS = 1000 / SERVER_TICK_HZ;
const RECONNECT_GRACE_MS = 20000;

const BOT_NAMES = [
  '[BOT] Nova-Prime',
  '[BOT] Lambda-7',
  '[BOT] Ergo-Agent',
  '[BOT] Bedrock-X',
  '[BOT] Shield-Ops',
  '[BOT] Glacier-9',
  '[BOT] Aurora-SQL',
];

const TOPIC_NOTICES = {
  tooFew: 'No pudimos preparar suficientes preguntas sobre ese tema. Jugaremos con el banco del juego.',
  rejected: 'Ese tema no está disponible. Jugaremos con el banco del juego.',
  unavailable: 'No pudimos preparar las preguntas a tiempo. Jugaremos con el banco del juego.',
  player: 'Has creado varias salas con tema en poco tiempo. Jugaremos con el banco del juego.',
  global: 'Hoy hay muchas salas con tema. Jugaremos con el banco del juego.',
} as const;

export interface RoomManagerOptions {
  questionGenerator?: TopicQuestionGenerator;
  spendLimiter?: SpendLimiter;
  topicTimeoutMs?: number;
  publishMetric?: typeof publishCloudWatchMetric;
}

export class RoomManager {
  readonly results = new SessionResults();
  private io: Server;
  private rooms = new Map<string, GameRoom>();
  private socketToRoom = new Map<string, { roomCode: string; playerId: string }>();

  private readonly questionGenerator: TopicQuestionGenerator;
  private readonly spendLimiter: SpendLimiter;
  private readonly topicTimeoutMs: number;
  private readonly publishMetric: typeof publishCloudWatchMetric;

  constructor(io: Server, options: RoomManagerOptions = {}) {
    this.io = io;
    this.questionGenerator = options.questionGenerator ?? createBedrockTopicGenerator();
    this.spendLimiter = options.spendLimiter ?? new SpendLimiter();
    this.topicTimeoutMs = options.topicTimeoutMs ?? TOPIC_GENERATION_TIMEOUT_MS;
    this.publishMetric = options.publishMetric ?? publishCloudWatchMetric;
  }

  public getStats() {
    let activeMatches = 0;
    let connectedPlayers = 0;
    for (const room of this.rooms.values()) {
      if (room.status === 'playing') activeMatches++;
      for (const p of room.players.values()) {
        if (!p.isBot && p.connected) connectedPlayers++;
      }
    }
    return {
      totalRooms: this.rooms.size,
      activeMatches,
      connectedPlayers,
    };
  }

  public listJoinableRooms() {
    const list: Array<{
      roomCode: string;
      hostName: string;
      playerCount: number;
      maxPlayers: number;
      status: RoomStatus;
      mode: MatchMode;
    }> = [];
    for (const room of this.rooms.values()) {
      if (
        room.mode === 'competitive' &&
        !room.topic &&
        room.status === 'waiting' &&
        room.players.size < room.maxPlayers
      ) {
        const host = room.players.get(room.hostId);
        list.push({
          roomCode: room.roomCode,
          hostName: host?.username || 'Architect',
          playerCount: room.players.size,
          maxPlayers: room.maxPlayers,
          status: room.status,
          mode: room.mode,
        });
      }
    }
    return list;
  }

  private createPlayerEntity(params: {
    id: string;
    socketId: string | null;
    username: string;
    skinId: string;
    isBot: boolean;
  }): ServerPlayer {
    return {
      id: params.id,
      socketId: params.socketId,
      username: params.username,
      skinId: COSMETIC_SKINS.find(s => s.id === params.skinId)?.id ?? COSMETIC_SKINS[0].id,
      isBot: params.isBot,
      ready: params.isBot,
      connected: true,
      disconnectedAt: null,
      x: 400,
      y: 400,
      vx: 0,
      vy: 0,
      inputX: 0,
      inputY: 0,
      aimAngle: 0,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      shield: 0,
      maxShield: PLAYER_MAX_SHIELD,
      energy: PLAYER_START_ENERGY,
      maxEnergy: PLAYER_MAX_ENERGY,
      alive: true,
      eliminatedAt: null,
      kills: 0,
      questionScore: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      categoryBreakdown: {},
      askedQuestionIds: new Set(),
      duel: null,
      chest: null,
      lastChestId: null,
      duelReadyAt: 0,
      portalCooldownUntil: 0,
      cooldowns: {
        shield_protection: 0,
        cloudfront_dash: 0,
      },
      lastHitAt: 0,
      seeksPlayer: false,
      triedRecovery: false,
      botNextDecisionAt: 0,
      botTargetX: 1200,
      botTargetY: 1200,
    };
  }

  public createRoom(params: {
    socket: Socket;
    playerId: string;
    username: string;
    skinId: string;
    mode: MatchMode;
    botCount?: number;
    topic?: string;
  }): GameRoom {
    this.leaveCurrentRoom(params.socket);

    let roomCode = generateRoomCode();
    while (this.rooms.has(roomCode)) {
      roomCode = generateRoomCode();
    }

    const room: GameRoom = {
      roomCode,
      matchId: crypto.randomUUID(),
      mode: params.mode,
      status: 'waiting',
      hostId: params.playerId,
      maxPlayers: params.mode === 'competitive' ? MAX_PLAYERS : BOT_NAMES.length + 1,
      countdownSec: null,
      startedAt: null,
      players: new Map(),
      openedChests: new Set(),
      crystalRespawns: new Map(),
      healRespawns: new Map(),
      pendingEffects: [],
      attemptsLog: [],
      eliminationOrder: [],
      matchPersisted: false,
    };

    // Topic is ignored in training and when empty. The topic is already cleaned by the caller.
    const topicName = params.mode === 'training' ? '' : (params.topic ?? '').trim();
    if (topicName) {
      room.topic = {
        name: topicName,
        status: 'preparing',
        questions: [],
        notice: null,
        nameHidden: false,
        generationId: crypto.randomUUID(),
        abort: new AbortController(),
      };
    }

    const host = this.createPlayerEntity({
      id: params.playerId,
      socketId: params.socket.id,
      username: params.username,
      skinId: params.skinId,
      isBot: false,
    });
    host.ready = true;
    room.players.set(host.id, host);

    if (params.mode === 'training') {
      const count = Math.max(1, Math.min(7, params.botCount ?? 5));
      for (let i = 0; i < count; i++) {
        const botId = `bot-${roomCode}-${i + 1}`;
        const bot = this.createPlayerEntity({
          id: botId,
          socketId: null,
          username: BOT_NAMES[i % BOT_NAMES.length],
          skinId: COSMETIC_SKINS[(i + 1) % COSMETIC_SKINS.length].id,
          isBot: true,
        });
        room.players.set(bot.id, bot);
      }
    }

    this.rooms.set(roomCode, room);
    this.socketToRoom.set(params.socket.id, { roomCode, playerId: params.playerId });
    params.socket.join(roomCode);

    this.emitRoomState(room);
    logStructured('info', 'room_created', { roomCode, mode: params.mode, host: params.username });

    if (params.mode === 'training') {
      // Immediately launch training match without waiting for human peers
      this.startMatchNow(room);
    }

    return room;
  }

  /**
   * Generates the topic question pool in the background. Called by server.ts after the
   * room:create ack. Always settles the room as `ready` or `bank` within the timeout.
   */
  public startTopicGeneration(room: GameRoom): void {
    const topic = room.topic;
    if (!topic || topic.status !== 'preparing') return;

    const generationId = topic.generationId;
    const startedAt = Date.now();
    let timer: NodeJS.Timeout | null = null;

    const isCurrent = (): boolean =>
      this.rooms.get(room.roomCode) === room &&
      room.topic === topic &&
      topic.generationId === generationId &&
      topic.status === 'preparing';

    const publish = (name: string, value: number, unit?: 'Count' | 'Milliseconds'): void => {
      try {
        void Promise.resolve(this.publishMetric(name, value, unit)).catch((err) => {
          logStructured('warn', 'topic_metric_failed', {
            roomCode: room.roomCode,
            metricName: name,
            message: err instanceof Error ? err.message : 'Unknown error',
          });
        });
      } catch (err) {
        logStructured('warn', 'topic_metric_failed', {
          roomCode: room.roomCode,
          metricName: name,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    };

    const settle = (
      status: 'ready' | 'bank',
      notice: string | null,
      extra: { questions?: QuestionRecord[]; nameHidden?: boolean; discarded?: number } = {}
    ): void => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      topic.timeoutTimer = undefined;
      topic.status = status;
      topic.notice = status === 'bank' ? notice : null;
      topic.questions = status === 'ready' ? extra.questions ?? [] : [];
      topic.nameHidden = Boolean(extra.nameHidden);
      const durationMs = Date.now() - startedAt;
      logStructured('info', 'topic_generation_settled', {
        roomCode: room.roomCode,
        status,
        questionCount: topic.questions.length,
        durationMs,
      });
      if (status === 'ready') publish('TopicRoomsGenerated', 1);
      publish('TopicGenerationMs', durationMs, 'Milliseconds');
      publish('TopicQuestionsDiscarded', extra.discarded ?? 0);
      this.emitRoomState(room);
    };

    const limit = this.spendLimiter.tryAcquire(room.hostId);
    if (limit === 'player') {
      settle('bank', TOPIC_NOTICES.player);
      return;
    }
    if (limit === 'global') {
      settle('bank', TOPIC_NOTICES.global);
      return;
    }

    timer = setTimeout(() => {
      timer = null;
      topic.timeoutTimer = undefined;
      if (!isCurrent()) return;
      topic.abort.abort();
      settle('bank', TOPIC_NOTICES.unavailable);
    }, this.topicTimeoutMs);
    topic.timeoutTimer = timer;

    void (async () => {
      let result: GenerationResult;
      try {
        result = await this.questionGenerator({
          topic: topic.name,
          roomCode: room.roomCode,
          count: TOPIC_QUESTIONS_REQUESTED,
          signal: topic.abort.signal,
        });
      } catch (err) {
        logStructured('warn', 'topic_generation_failed', {
          roomCode: room.roomCode,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
        result = { status: 'unavailable', reason: 'error', calledBedrock: true };
      }

      if (!isCurrent()) {
        // Room closed, timed out or superseded: drop the result silently.
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        return;
      }

      if (result.status === 'rejected') {
        settle('bank', TOPIC_NOTICES.rejected, { nameHidden: true });
      } else if (result.status === 'ok') {
        if (decideTopicOutcome(result.questions.length) === 'ready') {
          settle('ready', null, { questions: result.questions, discarded: result.discarded });
        } else {
          settle('bank', TOPIC_NOTICES.tooFew, { discarded: result.discarded });
        }
      } else {
        settle('bank', TOPIC_NOTICES.unavailable);
      }
    })();
  }

  public joinRoom(params: {
    socket: Socket;
    roomCode: string;
    playerId: string;
    username: string;
    skinId: string;
  }): { ok: boolean; error?: string; room?: GameRoom } {
    const code = params.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `La sala ${code} no existe o ya finalizó.` };
    }

    if (room.status === 'finished') return { ok: false, error: 'La partida ya terminó.' };
    // Reconnect check
    const existing = room.players.get(params.playerId);
    if (existing) {
      if (existing.socketId === params.socket.id) return { ok: true, room };
      if (existing.connected) return { ok: false, error: 'Ese jugador ya está en la sala. Elige otro nombre.' };
      this.leaveCurrentRoom(params.socket);
      existing.socketId = params.socket.id;
      existing.connected = true;
      existing.disconnectedAt = null;
      this.socketToRoom.set(params.socket.id, { roomCode: code, playerId: params.playerId });
      params.socket.join(code);
      this.emitRoomState(room);
      if (room.status === 'playing') {
        params.socket.emit('match:started', {
          roomCode: room.roomCode,
          mode: room.mode,
          mapVersion: MAP_DATA.version,
        });
        if (existing.duel) this.sendDuel(existing, existing.duel);
      }
      return { ok: true, room };
    }

    if (room.mode === 'training') {
      return { ok: false, error: 'Esta sala es una sesión privada de entrenamiento.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, error: 'La partida ya comenzó. Únete a otra sala en espera.' };
    }
    if (room.players.size >= room.maxPlayers) {
      return { ok: false, error: `La sala está llena (${room.maxPlayers}/${room.maxPlayers} jugadores).` };
    }

    this.leaveCurrentRoom(params.socket);
    const player = this.createPlayerEntity({
      id: params.playerId,
      socketId: params.socket.id,
      username: params.username,
      skinId: params.skinId,
      isBot: false,
    });
    room.players.set(player.id, player);
    this.socketToRoom.set(params.socket.id, { roomCode: code, playerId: params.playerId });
    params.socket.join(code);

    this.emitRoomState(room);
    logStructured('info', 'room_joined', { roomCode: code, player: params.username });
    return { ok: true, room };
  }

  public quickJoinOrCreate(params: {
    socket: Socket;
    playerId: string;
    username: string;
    skinId: string;
  }): GameRoom {
    for (const room of this.rooms.values()) {
      if (
        room.mode === 'competitive' &&
        !room.topic &&
        room.status === 'waiting' &&
        room.players.size < room.maxPlayers &&
        !room.players.has(params.playerId)
      ) {
        const res = this.joinRoom({ ...params, roomCode: room.roomCode });
        if (res.ok && res.room) return res.room;
      }
    }
    return this.createRoom({ ...params, mode: 'competitive' });
  }

  public setReady(socket: Socket, ready: boolean): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    if (!room || room.status !== 'waiting') return;
    const player = room.players.get(ref.playerId);
    if (!player) return;
    player.ready = ready;
    this.emitRoomState(room);
  }

  public setSkin(socket: Socket, skinId: string): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    if (!room || room.status !== 'waiting') return;
    if (!COSMETIC_SKINS.some((s) => s.id === skinId)) return;
    const player = room.players.get(ref.playerId);
    if (!player) return;
    player.skinId = skinId;
    this.emitRoomState(room);
  }

  public requestStartMatch(socket: Socket): { ok: boolean; error?: string } {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return { ok: false, error: 'No estás en una sala.' };
    const room = this.rooms.get(ref.roomCode);
    if (!room) return { ok: false, error: 'Sala no encontrada.' };
    if (room.hostId !== ref.playerId) {
      return { ok: false, error: 'Solo el anfitrión puede iniciar la partida.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, error: 'La partida ya se está iniciando.' };
    }
    if (room.topic?.status === 'preparing') {
      return { ok: false, error: 'Estamos preparando las preguntas. Espera unos segundos' };
    }
    if (room.mode === 'competitive' && room.players.size < 2) {
      return {
        ok: false,
        error:
          'Se necesitan al menos 2 jugadores reales para Battle Royale competitivo. Comparte el código de sala o usa el modo Entrenamiento.',
      };
    }

    const notReady = [...room.players.values()].filter((p) => !p.isBot && !p.ready);
    if (notReady.length > 0) {
      return { ok: false, error: 'Todos los jugadores deben marcarse como listos.' };
    }

    this.beginCountdown(room);
    return { ok: true };
  }

  private beginCountdown(room: GameRoom): void {
    room.status = 'countdown';
    room.countdownSec = 3;
    this.emitRoomState(room);

    room.countdownTimer = setInterval(() => {
      if (room.countdownSec === null) return;
      room.countdownSec -= 1;
      if (room.countdownSec <= 0) {
        if (room.countdownTimer) clearInterval(room.countdownTimer);
        room.countdownTimer = undefined;
        room.countdownSec = null;
        this.startMatchNow(room);
      } else {
        this.emitRoomState(room);
      }
    }, 1000);
  }

  private startMatchNow(room: GameRoom): void {
    room.status = 'playing';
    room.startedAt = Date.now();
    room.matchId = crypto.randomUUID();
    room.openedChests.clear();
    room.crystalRespawns.clear();
    room.healRespawns.clear();
    room.eliminationOrder = [];
    room.attemptsLog = [];
    room.matchPersisted = false;

    // Assign balanced spawn points around the 8 outer regions
    const shuffledSpawns = MAP_DATA.spawnPoints.slice(0, room.players.size <= 8 ? 8 : MAX_PLAYERS);
    for (let i = shuffledSpawns.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [shuffledSpawns[i], shuffledSpawns[j]] = [shuffledSpawns[j], shuffledSpawns[i]];
    }
    let idx = 0;
    for (const player of room.players.values()) {
      const sp = shuffledSpawns[idx];
      idx++;
      player.x = sp.x;
      player.y = sp.y;
      player.vx = 0;
      player.vy = 0;
      player.inputX = 0;
      player.inputY = 0;
      player.hp = PLAYER_MAX_HP;
      player.shield = 0;
      player.energy = PLAYER_START_ENERGY;
      player.alive = true;
      player.eliminatedAt = null;
      player.kills = 0;
      player.questionScore = 0;
      player.correctAnswers = 0;
      player.incorrectAnswers = 0;
      player.categoryBreakdown = {};
      player.askedQuestionIds.clear();
      player.duel = null;
      player.chest = null;
      player.lastChestId = null;
      player.duelReadyAt = room.startedAt + 3000;
      player.portalCooldownUntil = 0;
      player.cooldowns = {
        shield_protection: 0,
        cloudfront_dash: 0,
      };
      player.botTargetX = sp.x;
      player.botTargetY = sp.y;
    }

    // Guarantee a nearby first opponent in practice, even if all other bots pair up.
    if (room.mode === 'training') {
      const host = room.players.get(room.hostId)!;
      const distance = (p: ServerPlayer) => Math.hypot(p.x - host.x, p.y - host.y);
      const closest = [...room.players.values()].filter(p => p.isBot).sort((a, b) => distance(a) - distance(b))[0];
      if (closest) closest.seeksPlayer = true;
    }

    this.emitRoomState(room);
    this.io.to(room.roomCode).emit('match:started', {
      roomCode: room.roomCode,
      mode: room.mode,
      mapVersion: MAP_DATA.version,
    });

    const stats = this.getStats();
    void publishCloudWatchMetric('ActiveMatches', stats.activeMatches, 'Count');
    void publishCloudWatchMetric('ConnectedPlayers', stats.connectedPlayers, 'Count');

    room.tickTimer = setInterval(() => this.tickRoom(room), TICK_MS);
  }

  public handlePlayerInput(
    socket: Socket,
    payload: { dx: number; dy: number; aimAngle: number }
  ): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    if (!room || room.status !== 'playing') return;
    const player = room.players.get(ref.playerId);
    if (!player || !player.alive || player.duel || player.chest || player.socketId !== socket.id) return;

    const { nx, ny } = normalizeMoveVector(payload.dx, payload.dy);
    player.inputX = nx;
    player.inputY = ny;
    if (Number.isFinite(payload.aimAngle)) {
      player.aimAngle = payload.aimAngle;
    }
  }

  public handleAbilityUse(
    socket: Socket,
    payload: { abilityId: CoreAbilityId; aimAngle: number }
  ): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    if (!room || room.status !== 'playing') return;
    const player = room.players.get(ref.playerId);
    if (!player || !player.alive || player.duel || player.chest || player.socketId !== socket.id) return;

    this.executeAbility(room, player, payload.abilityId, payload.aimAngle, Date.now());
  }

  private executeAbility(
    room: GameRoom,
    player: ServerPlayer,
    abilityId: CoreAbilityId,
    aimAngle: number,
    now: number
  ): boolean {
    const def = ABILITIES[abilityId];
    if (!def || !def.implementedInCore) return false;
    if (abilityId === 'shield_protection' && player.shield >= player.maxShield) return false;
    if (player.energy < def.energyCost) return false;
    if ((player.cooldowns[abilityId] || 0) > now) return false;

    const angle = Number.isFinite(aimAngle) ? aimAngle : player.aimAngle;
    player.aimAngle = angle;
    player.energy = Math.max(0, player.energy - def.energyCost);
    player.cooldowns[abilityId] = now + def.cooldownMs;

    if (abilityId === 'shield_protection') {
      player.shield = Math.min(player.maxShield, player.shield + (def.shieldAmount ?? 15));
      room.pendingEffects.push({
        id: `fx-${now}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'shield',
        x: player.x,
        y: player.y,
        colorHex: def.colorHex,
      });
      return true;
    }

    if (abilityId === 'cloudfront_dash') {
      const dashDist = def.dashDistance ?? 175;
      const steps = 8;
      let cx = player.x;
      let cy = player.y;
      const startX = player.x;
      const startY = player.y;
      for (let i = 0; i < steps; i++) {
        const nextX = cx + (Math.cos(angle) * dashDist) / steps;
        const nextY = cy + (Math.sin(angle) * dashDist) / steps;
        const resolved = resolveCircleMapCollision(nextX, nextY, PLAYER_RADIUS);
        cx = resolved.x;
        cy = resolved.y;
        if (resolved.collided) break;
      }
      player.x = cx;
      player.y = cy;
      room.pendingEffects.push({
        id: `fx-${now}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'dash',
        x: startX,
        y: startY,
        targetX: cx,
        targetY: cy,
        colorHex: def.colorHex,
      });
      return true;
    }

    return false;
  }

  private pickQuestion(room: GameRoom, x: number, y: number, excludeIds: Set<string>): QuestionRecord {
    if (room.topic?.status === 'ready') {
      const topicQuestion = pickTopicQuestion(room.topic.questions, excludeIds, crypto.randomInt(1_000_000));
      if (topicQuestion) return topicQuestion;
    }
    return selectDuelQuestion({
      category: Math.random() < 0.5 ? getRegionAt(x, y).category : 'mixed',
      excludeIds,
      seed: crypto.randomInt(1_000_000),
    });
  }

  private checkChest(room: GameRoom, player: ServerPlayer, now: number) {
    if (!player.connected) return;
    const node = MAP_DATA.chests.find(c => Math.hypot(player.x - c.x, player.y - c.y) <= CHEST_RADIUS);
    if (!node) {
      player.lastChestId = null;
      return;
    }
    if (node.id === player.lastChestId || room.openedChests.has(node.id) ||
        [...room.players.values()].some(p => p.chest?.node === node)) return;
    const reward = chestReward(player, node.rare);
    if (!reward.hp && !reward.shield && !reward.energy) return;

    const question = this.pickQuestion(room, node.x, node.y, player.askedQuestionIds);
    const id = crypto.randomUUID();
    player.chest = { id, node, question, startedAt: now, expiresAt: now + question.timeLimit * 1000 };
    player.lastChestId = node.id;
    player.askedQuestionIds.add(question.id);
    player.inputX = player.inputY = player.vx = player.vy = 0;
    if (player.isBot) {
      if (player.hp <= 50) player.triedRecovery = true;
      player.botNextDecisionAt = now + 1800 + Math.random() * 1800;
    } else if (player.socketId) {
      const payload: ChestQuestion = {
        ...toClientQuestion({ question, attemptId: id, now }),
        kind: 'chest', rare: node.rare, reward, energyReward: 0,
      };
      this.io.to(player.socketId).emit('chest:question', payload);
    }
  }

  public handleChestAnswer(socket: Socket, payload: { attemptId: string; answer: string }): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    const player = room?.players.get(ref.playerId);
    if (room?.status !== 'playing' || !player?.alive || player.socketId !== socket.id ||
        !player.chest || player.chest.id !== payload.attemptId) return;
    const now = Date.now();
    const outcome = now >= player.chest.expiresAt ? 'expired' : !payload.answer.trim() ? 'skipped'
      : gradeQuestionAnswer(player.chest.question, payload.answer) ? 'opened' : 'incorrect';
    this.resolveChest(room, player, outcome, now);
  }

  private resolveChest(room: GameRoom, player: ServerPlayer, outcome: ChestResult['outcome'], now: number) {
    const attempt = player.chest;
    if (!attempt) return;
    const { node, question, id } = attempt;
    player.chest = null;
    player.botNextDecisionAt = 0;
    const opened = outcome === 'opened';
    if (outcome !== 'skipped') {
      this.recordAnswer(room, attempt, player, opened, now);
      player.duelReadyAt = Math.max(player.duelReadyAt, now + 2300);
    }
    const reward = opened ? chestReward(player, node.rare) : null;
    if (reward) {
      room.openedChests.add(node.id);
      player.hp += reward.hp;
      player.shield += reward.shield;
      player.energy += reward.energy;
      room.pendingEffects.push({
        id, type: 'shield', x: node.x, y: node.y, colorHex: node.rare ? '#c791ff' : '#ffbf35',
      });
    }
    if (player.socketId) {
      const result: ChestResult = {
        attemptId: id, outcome, reward,
        correctAnswer: outcome === 'skipped' ? '' : question.correctAnswer,
        explanation: outcome === 'skipped' ? '' : question.explanation,
      };
      this.io.to(player.socketId).emit('chest:result', result);
    }
  }

  private sendDuel(player: ServerPlayer, duel: Duel): void {
    if (!player.socketId) return;
    const rival = duel.pair.find(p => p !== player)!;
    const question: DuelQuestion = {
      ...toClientQuestion({ question: duel.question, attemptId: duel.id, now: duel.startedAt }),
      kind: 'duel',
      rival: rival.username,
      rivalHp: Math.ceil(rival.hp),
      rivalShield: Math.ceil(rival.shield),
      damage: DUEL_DAMAGE,
      answered: duel.answered.has(player.id),
    };
    this.io.to(player.socketId).emit('duel:question', question);
  }

  private pairRivals(room: GameRoom, players: ServerPlayer[], now: number): void {
    const free = players.filter(p => p.alive && p.connected && !p.duel && !p.chest && now >= p.duelReadyAt);
    const pairs: { a: ServerPlayer; b: ServerPlayer; distance: number }[] = [];
    for (const [idx, a] of free.entries()) {
      for (const b of free.slice(idx + 1)) {
        if (a.isBot && b.isBot && (a.seeksPlayer || b.seeksPlayer)) continue;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance <= DUEL_RADIUS && clearPath(a, b, 2)) pairs.push({ a, b, distance });
      }
    }

    // Reserve both participants before considering the next closest pair.
    for (const { a, b } of pairs.sort((x, y) => x.distance - y.distance)) {
      if (a.duel || b.duel) continue;
      if (!a.isBot || !b.isBot) {
        for (const p of players) p.seeksPlayer = false;
      }
      const asked = new Set([...a.askedQuestionIds, ...b.askedQuestionIds]);
      const question = this.pickQuestion(room, (a.x + b.x) / 2, (a.y + b.y) / 2, asked);
      const duel: Duel = {
        id: crypto.randomUUID(), pair: [a, b], question, startedAt: now,
        expiresAt: now + question.timeLimit * 1000, answered: new Set(),
      };
      for (const player of duel.pair) {
        player.duel = duel;
        player.askedQuestionIds.add(question.id);
        player.inputX = player.inputY = player.vx = player.vy = 0;
        if (player.isBot) {
          const botOnly = a.isBot && b.isBot;
          player.botNextDecisionAt = now + (botOnly ? 1600 : 4700) + Math.random() * (botOnly ? 2100 : 3900);
        } else {
          this.sendDuel(player, duel);
        }
      }
    }
  }

  public handleSubmitAnswer(socket: Socket, payload: { attemptId: string; answer: string }): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    const player = room?.players.get(ref.playerId);
    if (room?.status !== 'playing' || !player?.alive || player.socketId !== socket.id) return;
    const duel = player.duel;
    if (!duel || payload.attemptId !== duel.id || duel.answered.has(player.id)) return;
    const now = Date.now();
    if (now >= duel.expiresAt) return this.resolveDuel(room, duel, null, now);
    this.answerDuel(room, duel, player, gradeQuestionAnswer(duel.question, payload.answer), now);
  }

  private answerDuel(room: GameRoom, duel: Duel, player: ServerPlayer, correct: boolean, now: number) {
    duel.answered.add(player.id);
    this.recordAnswer(room, duel, player, correct, now);
    if (correct || duel.answered.size === 2) {
      this.resolveDuel(room, duel, correct ? player : null, now);
    } else if (player.socketId) {
      this.io.to(player.socketId).emit('duel:miss', duel.id);
    }
  }

  private recordAnswer(room: GameRoom, attempt: Attempt, player: ServerPlayer, correct: boolean, now: number) {
    const { question } = attempt;
    if (correct) {
      player.correctAnswers++;
      player.questionScore = Math.min(MAX_SCORE_FROM_QUESTIONS_PER_MATCH,
        player.questionScore + getQuestionPoints(question.difficulty));
      if ('pair' in attempt) player.energy = Math.min(PLAYER_MAX_ENERGY, player.energy + question.energyReward);
    } else {
      player.incorrectAnswers++;
    }
    this.recordCategoryOutcome(player, question.topicName ?? question.category, correct);
    room.attemptsLog.push({
      playerId: player.id, questionId: question.id, category: question.category,
      isCorrect: correct, responseTimeMs: Math.max(0, now - attempt.startedAt),
    });
  }

  private resolveDuel(room: GameRoom, duel: Duel, winner: ServerPlayer | null, now: number, cancelled = false) {
    // Release both locks synchronously, before processing damage, elimination or any other answer.
    for (const player of duel.pair) {
      player.duel = null;
      player.duelReadyAt = now + DUEL_RECOVERY_MS;
      player.botNextDecisionAt = 0;
      if (!cancelled && !winner && !duel.answered.has(player.id)) {
        this.recordAnswer(room, duel, player, false, now);
      }
    }
    let damage = 0;
    let absorbed = 0;
    let eliminated = false;
    if (winner) {
      const target = duel.pair.find(p => p !== winner)!;
      const hit = applyDamageWithShield(target.hp, target.shield, DUEL_DAMAGE);
      absorbed = Math.round(hit.absorbed);
      damage = Math.round(target.hp + target.shield - hit.hp - hit.shield);
      target.hp = hit.hp;
      target.shield = hit.shield;
      target.lastHitAt = now;
      room.pendingEffects.push({
        id: duel.id, type: 'hit', x: target.x, y: target.y, value: damage, colorHex: '#ff6152',
      });
      eliminated = hit.hp === 0;
      if (eliminated) this.eliminatePlayer(room, target, winner, 'Duelo', now);
    }
    for (const player of duel.pair) {
      if (!player.socketId) continue;
      const result: QuestionAnswerResult = {
        attemptId: duel.id,
        outcome: cancelled ? 'cancelled' : !winner ? 'draw' : winner === player ? 'won' : 'lost',
        correctAnswer: duel.question.correctAnswer,
        explanation: duel.question.explanation,
        damage, absorbed, eliminated,
      };
      this.io.to(player.socketId).emit('duel:result', result);
    }
  }

  private recordCategoryOutcome(player: ServerPlayer, category: string, isCorrect: boolean) {
    if (!player.categoryBreakdown[category]) {
      player.categoryBreakdown[category] = { correct: 0, total: 0 };
    }
    player.categoryBreakdown[category].total += 1;
    if (isCorrect) {
      player.categoryBreakdown[category].correct += 1;
    }
  }

  public leaveCurrentRoom(socket: Socket, connectionLost = false): void {
    const ref = this.socketToRoom.get(socket.id);
    if (!ref) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(ref.roomCode);

    const room = this.rooms.get(ref.roomCode);
    if (!room) return;

    const player = room.players.get(ref.playerId);
    if (!player) return;

    if (room.status === 'countdown') {
      clearInterval(room.countdownTimer);
      room.countdownSec = null;
      room.status = 'waiting';
    }
    if (room.status === 'waiting' || room.status === 'finished') {
      room.players.delete(ref.playerId);
      if (room.hostId === ref.playerId) {
        const nextHuman = [...room.players.values()].find((p) => !p.isBot);
        if (nextHuman) {
          room.hostId = nextHuman.id;
        }
      }
      const anyHumans = [...room.players.values()].some((p) => !p.isBot && p.connected);
      if (!anyHumans) {
        this.destroyRoom(room);
      } else {
        this.emitRoomState(room);
      }
      return;
    }

    // Active match: allow reconnect grace period unless training mode
    if (room.mode === 'training') {
      this.destroyRoom(room);
      return;
    }

    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();
    player.chest = null;
    player.inputX = 0;
    player.inputY = 0;
    if (!connectionLost && player.alive && [...room.players.values()].some(p => p !== player && p.alive)) {
      this.eliminatePlayer(room, player, null, 'Abandono', Date.now());
    }
    this.emitRoomState(room);
  }

  private destroyRoom(room: GameRoom): void {
    if (room.countdownTimer) clearInterval(room.countdownTimer);
    if (room.tickTimer) clearInterval(room.tickTimer);
    if (room.topic) {
      // Cancel any in-flight generation: abort the call, drop the timeout and
      // invalidate the generation id so late results are discarded (Req 14.1-14.3).
      if (room.topic.timeoutTimer) {
        clearTimeout(room.topic.timeoutTimer);
        room.topic.timeoutTimer = undefined;
      }
      room.topic.abort.abort();
      room.topic.generationId = crypto.randomUUID();
    }
    this.rooms.delete(room.roomCode);
    logStructured('info', 'room_destroyed', { roomCode: room.roomCode });
  }

  private emitRoomState(room: GameRoom): void {
    const payload: RoomStatePayload = {
      roomCode: room.roomCode,
      mode: room.mode,
      status: room.status,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      countdownSec: room.countdownSec,
      players: [...room.players.values()].map((p) => ({
        id: p.id,
        username: p.username,
        skinId: p.skinId,
        ready: p.ready,
        isHost: p.id === room.hostId,
        isBot: p.isBot,
        connected: p.connected,
      })),
    };
    if (room.topic) {
      const t = room.topic;
      payload.topic = {
        status: t.status,
        name: t.status === 'preparing' || t.nameHidden ? null : t.name,
        questionCount: t.status === 'ready' ? t.questions.length : null,
        notice: t.notice,
      };
    }
    this.io.to(room.roomCode).emit('room:state', payload);
  }

  private tickRoom(room: GameRoom): void {
    if (room.status !== 'playing' || !room.startedAt) return;
    const now = Date.now();
    const dt = TICK_MS / 1000;
    const elapsedSec = (now - room.startedAt) / 1000;
    const storm = computeStormState(elapsedSec);

    // A single shared clock governs human and bot answers.
    const duels = new Set([...room.players.values()].map(p => p.duel));
    for (const duel of duels) {
      if (!duel) continue;
      if (now >= duel.expiresAt) {
        this.resolveDuel(room, duel, null, now);
        continue;
      }
      for (const bot of duel.pair) {
        if (bot.duel !== duel || !bot.isBot || duel.answered.has(bot.id) || now < bot.botNextDecisionAt) continue;
        this.answerDuel(room, duel, bot, Math.random() < 0.64, now);
      }
    }

    // Update players and bots
    const allPlayers = [...room.players.values()];
    for (const player of allPlayers) {
      if (!player.alive) continue;
      if (!allPlayers.some(p => p !== player && p.alive)) break;

      // Disconnect timeout elimination
      if (!player.isBot && !player.connected && player.disconnectedAt) {
        if (now - player.disconnectedAt > RECONNECT_GRACE_MS) {
          this.eliminatePlayer(room, player, null, 'Desconexión', now);
          continue;
        }
      }

      if (player.duel) continue;

      // The storm continues while a chest is reserved, even if a player waits out the timer.
      if (player.chest) {
        if (now >= player.chest.expiresAt) this.resolveChest(room, player, 'expired', now);
        else if (player.isBot && now >= player.botNextDecisionAt) {
          this.resolveChest(room, player, Math.random() < 0.7 ? 'opened' : 'incorrect', now);
        }
      } else {
        this.movePlayer(room, player, allPlayers, storm, now, elapsedSec, dt);
        this.checkChest(room, player, now);
      }

      // Digital Storm damage
      if (storm.damagePerSecond > 0 && isOutsideStorm(player.x, player.y, storm)) {
        const stormDmg = storm.damagePerSecond * dt;
        const dmgRes = applyDamageWithShield(player.hp, player.shield, stormDmg);
        player.hp = dmgRes.hp;
        player.shield = dmgRes.shield;
        if (player.hp <= 0) {
          this.eliminatePlayer(room, player, null, 'Tormenta', now);
        }
      }
    }

    this.pairRivals(room, allPlayers, now);

    // Broadcast authoritative snapshot
    const alivePlayers = allPlayers.filter((p) => p.alive);
    const tickPayload: MatchTickPayload = {
      serverTime: now,
      elapsedSec: Math.round(elapsedSec * 10) / 10,
      mode: room.mode,
      roomCode: room.roomCode,
      aliveCount: alivePlayers.length,
      totalPlayers: allPlayers.length,
      players: allPlayers.map((p): PlayerSnapshot => ({
        id: p.id,
        username: p.username,
        skinId: p.skinId,
        isBot: p.isBot,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        aimAngle: Math.round(p.aimAngle * 100) / 100,
        hp: Math.ceil(p.hp),
        maxHp: p.maxHp,
        shield: Math.ceil(p.shield),
        maxShield: p.maxShield,
        energy: Math.floor(p.energy),
        maxEnergy: p.maxEnergy,
        alive: p.alive,
        kills: p.kills,
        score: p.questionScore + p.kills * 50,
        correctAnswers: p.correctAnswers,
        incorrectAnswers: p.incorrectAnswers,
        dueling: Boolean(p.duel || p.chest),
        duelReadyAt: p.duelReadyAt,
        cooldowns: { ...p.cooldowns },
        lastHitAt: p.lastHitAt,
      })),
      openedChests: [...room.openedChests],
      reservedChests: allPlayers.flatMap(p => p.chest ? [p.chest.node.id] : []),
      crystals: MAP_DATA.crystals.map((c) => ({
        id: c.id,
        availableAt: room.crystalRespawns.get(c.id) ?? 0,
      })),
      healStations: MAP_DATA.healingStations.map((h) => ({
        id: h.id,
        availableAt: room.healRespawns.get(h.id) ?? 0,
      })),
      storm,
      effects: room.pendingEffects,
    };

    room.pendingEffects = [];
    this.io.to(room.roomCode).emit('match:tick', tickPayload);

    // Check Victory Condition
    if (alivePlayers.length <= 1) {
      void this.finishMatch(room, alivePlayers[0] ?? null);
    }
  }

  private movePlayer(room: GameRoom, player: ServerPlayer, allPlayers: ServerPlayer[],
    storm: ReturnType<typeof computeStormState>, now: number, elapsedSec: number, dt: number) {
    // Bots share the same movement and collision rules as players.
    if (player.isBot) {
      this.updateBotAI(room, player, allPlayers, storm, now, elapsedSec);
    }

    // Authoritative movement & speed cap
    const vx = player.inputX * PLAYER_BASE_SPEED;
    const vy = player.inputY * PLAYER_BASE_SPEED;
    const nextX = player.x + vx * dt;
    const nextY = player.y + vy * dt;
    const resolved = resolveCircleMapCollision(nextX, nextY, PLAYER_RADIUS);
    player.x = resolved.x;
    player.y = resolved.y;
    player.vx = vx;
    player.vy = vy;

    // Energy crystals pickup
    for (const crystal of MAP_DATA.crystals) {
      const avail = room.crystalRespawns.get(crystal.id) ?? 0;
      if (avail > now) continue;
      if (Math.hypot(player.x - crystal.x, player.y - crystal.y) < PLAYER_RADIUS + 18) {
        room.crystalRespawns.set(crystal.id, now + CRYSTAL_RESPAWN_MS);
        player.energy = Math.min(PLAYER_MAX_ENERGY, player.energy + crystal.energyValue);
        room.pendingEffects.push({
          id: `fx-${now}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'crystal',
          x: crystal.x,
          y: crystal.y,
          value: crystal.energyValue,
          colorHex: '#00F5FF',
        });
      }
    }

    // Healing stations
    if (player.hp < PLAYER_MAX_HP) {
      for (const hs of MAP_DATA.healingStations) {
        const avail = room.healRespawns.get(hs.id) ?? 0;
        if (avail > now) continue;
        if (Math.hypot(player.x - hs.x, player.y - hs.y) < PLAYER_RADIUS + 24) {
          room.healRespawns.set(hs.id, now + HEAL_STATION_COOLDOWN_MS);
          const healed = Math.min(PLAYER_MAX_HP - player.hp, hs.healAmount);
          player.hp += healed;
          room.pendingEffects.push({
            id: `fx-${now}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'heal',
            x: hs.x,
            y: hs.y,
            value: Math.round(healed),
            colorHex: '#22C55E',
          });
        }
      }
    }

    // Transport Portals
    if (now >= player.portalCooldownUntil) {
      for (const portal of MAP_DATA.portals) {
        if (Math.hypot(player.x - portal.x, player.y - portal.y) < PLAYER_RADIUS + 20) {
          const dest = MAP_DATA.portals.find((p) => p.id === portal.targetId);
          if (dest) {
            player.x = dest.x + 32;
            player.y = dest.y;
            player.portalCooldownUntil = now + PORTAL_COOLDOWN_MS;
            room.pendingEffects.push({
              id: `fx-${now}-${Math.random().toString(36).slice(2, 6)}`,
              type: 'portal',
              x: portal.x,
              y: portal.y,
              targetX: dest.x,
              targetY: dest.y,
              colorHex: portal.colorHex,
            });
            break;
          }
        }
      }
    }
  }

  private updateBotAI(room: GameRoom, bot: ServerPlayer, allPlayers: ServerPlayer[],
    storm: ReturnType<typeof computeStormState>, now: number, elapsedSec: number) {
    if (now >= bot.botNextDecisionAt) {
      bot.botNextDecisionAt = now + 450;
      const distance = (p: Point) => Math.hypot(p.x - bot.x, p.y - bot.y);
      const nearest = <T extends Point>(items: T[]) => items.sort((a, b) => distance(a) - distance(b))[0];
      const opponents = allPlayers.filter(p => p !== bot && p.alive && p.connected && !p.duel && !p.chest);
      const rival = bot.seeksPlayer ? opponents.find(p => !p.isBot) : nearest(opponents);
      const chest = nearest(MAP_DATA.chests.filter(c => !room.openedChests.has(c.id) &&
        c.id !== bot.lastChestId && !allPlayers.some(p => p.chest?.node === c) &&
        !isOutsideStorm(c.x, c.y, storm) && distance(c) < 330));
      const recovering = bot.duelReadyAt > now;
      const seekHeal = recovering && bot.hp <= 50 && !bot.triedRecovery;
      let target: Point = { x: storm.centerX, y: storm.centerY - 100 };
      if (!isOutsideStorm(bot.x, bot.y, storm)) {
        if (chest && !bot.seeksPlayer && (elapsedSec < 3 || seekHeal)) {
          target = chest;
        } else if (rival) {
          // Keep the two avatars and their nameplates distinct between rounds.
          target = distance(rival) < DUEL_RADIUS * 0.7 && clearPath(bot, rival, 2) ? bot : rival;
        }
      }
      const waypoint = nextWaypoint(bot, target);
      bot.botTargetX = waypoint.x;
      bot.botTargetY = waypoint.y;
    }
    const dx = bot.botTargetX - bot.x;
    const dy = bot.botTargetY - bot.y;
    const len = Math.hypot(dx, dy);
    bot.aimAngle = Math.atan2(dy, dx);
    const speed = bot.duelReadyAt > now ? 0.28 : 0.72;
    bot.inputX = len > 12 ? speed * dx / len : 0;
    bot.inputY = len > 12 ? speed * dy / len : 0;
  }

  private eliminatePlayer(
    room: GameRoom,
    victim: ServerPlayer,
    killer: ServerPlayer | null,
    cause: string,
    now: number
  ): void {
    if (!victim.alive) return;
    if (victim.chest) this.resolveChest(room, victim, 'skipped', now);
    victim.alive = false;
    victim.hp = 0;
    victim.shield = 0;
    victim.eliminatedAt = now;
    if (victim.duel) this.resolveDuel(room, victim.duel, null, now, true);
    room.eliminationOrder.push(victim.id);

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      killer.energy = Math.min(PLAYER_MAX_ENERGY, killer.energy + 25);
    }

    room.pendingEffects.push({
      id: `fx-kill-${now}-${victim.id}`,
      type: 'kill',
      x: victim.x,
      y: victim.y,
      colorHex: '#EF4444',
    });

    const killItem: KillFeedItem = {
      id: `kf-${now}-${victim.id}`,
      killerName: killer ? killer.username : cause,
      victimName: victim.username,
      cause,
      timestamp: now,
    };
    this.io.to(room.roomCode).emit('match:kill', killItem);
  }

  private async finishMatch(room: GameRoom, winner: ServerPlayer | null): Promise<void> {
    if (room.status === 'finished') return;
    room.status = 'finished';
    if (room.tickTimer) {
      clearInterval(room.tickTimer);
      room.tickTimer = undefined;
    }

    const endedAt = Date.now();
    const startedAt = room.startedAt ?? endedAt;
    const durationSec = Math.max(1, Math.round((endedAt - startedAt) / 1000));

    const allPlayers = [...room.players.values()];
    const total = allPlayers.length;

    // Position 1 is winner; others ordered reverse of eliminationOrder
    const standings: MatchPlayerResult[] = allPlayers.map((p) => {
      let finalPosition = total;
      if (winner && p.id === winner.id) {
        finalPosition = 1;
      } else {
        const elimIdx = room.eliminationOrder.indexOf(p.id);
        finalPosition = elimIdx >= 0 ? total - elimIdx : total;
      }

      const survivalTimeSec = p.eliminatedAt
        ? Math.max(1, Math.round((p.eliminatedAt - startedAt) / 1000))
        : durationSec;

      const score = calculateMatchScore({
        finalPosition,
        kills: p.kills,
        questionScoreAccumulated: p.questionScore,
      });

      const totalQ = p.correctAnswers + p.incorrectAnswers;
      return {
        playerId: p.id,
        username: p.username,
        skinId: p.skinId,
        isBot: p.isBot,
        finalPosition,
        kills: p.kills,
        score,
        correctAnswers: p.correctAnswers,
        incorrectAnswers: p.incorrectAnswers,
        accuracy: totalQ > 0 ? Math.round((p.correctAnswers / totalQ) * 100) : 0,
        survivalTimeSec,
        categoryBreakdown: p.categoryBreakdown,
      };
    });

    standings.sort((a, b) => a.finalPosition - b.finalPosition);

    // Topic rooms (including those that fell back to the bank) never count for ranking.
    const countsForRanking = !room.topic;
    if (countsForRanking) this.results.record(room.mode, standings, endedAt);
    let persistedToNeon = false;
    // CRITICAL RULE: Training mode with bots NEVER modifies competitive Neon leaderboard!
    if (countsForRanking && room.mode === 'competitive' && !room.matchPersisted) {
      room.matchPersisted = true;
      persistedToNeon = await persistCompetitiveMatchResult({
        matchId: room.matchId,
        roomCode: room.roomCode,
        mapVersion: MAP_DATA.version,
        winnerId: winner && !winner.isBot ? winner.id : null,
        startedAt: new Date(startedAt),
        endedAt: new Date(endedAt),
        durationSec,
        standings,
        attempts: room.attemptsLog,
      });
    }

    const payload: MatchFinishedPayload = {
      matchId: room.matchId,
      roomCode: room.roomCode,
      mode: room.mode,
      durationSec,
      winnerId: winner?.id ?? null,
      winnerName: winner?.username ?? 'Sin superviviente',
      persistedToNeon,
      ...(countsForRanking ? {} : { countsForRanking: false }),
      standings,
    };

    this.io.to(room.roomCode).emit('match:finished', payload);
    if (!allPlayers.some(p => !p.isBot && p.connected)) this.destroyRoom(room);
    this.emitRoomState(room);
    logStructured('info', 'match_finished', {
      roomCode: room.roomCode,
      mode: room.mode,
      winner: payload.winnerName,
      persistedToNeon,
    });
  }
}
