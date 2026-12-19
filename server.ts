import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { hydrateRuntimeSecrets, getSecretsStatus } from './server/aws/secretsManager';
import {
  isCloudWatchActive,
  logStructured,
  publishCloudWatchMetric,
} from './server/aws/cloudwatch';
import {
  generateBedrockTrainingScenario,
  generatePostMatchReport,
  getBedrockConfig,
} from './server/aws/cloudIntelligenceEngine';
import {
  checkNeonHealth,
  queryLeaderboard,
  queryPlayerProfile,
  seedValidatedQuestionsToNeon,
} from './server/db/client';
import {
  createGuestSession,
  getCognitoConfig,
  updateSessionSkin,
  verifyBearerToken,
} from './server/auth/authService';
import { RoomManager } from './server/game/roomManager';
import { validateTopicInput } from './shared/rules';
import type { CoreAbilityId, LeaderboardTab, MatchPlayerResult, QuestionCategory } from './shared/types';

// Simple in-memory sliding-window rate limiter per IP / socket
function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (key: string): boolean => {
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (entry.count >= maxRequests) return false;
    entry.count += 1;
    return true;
  };
}

function getAllowedOriginChecker() {
  const explicitOrigins = new Set(
    [
      process.env.APP_URL,
      process.env.VITE_API_URL,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ]
      .filter(Boolean)
      .map((u) => {
        try {
          return new URL(u!).origin;
        } catch {
          return u!;
        }
      })
  );

  return (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin) return callback(null, true);
    if (
      explicitOrigins.has(origin) ||
      origin.endsWith('.amplifyapp.com') ||
      origin.endsWith('.run.app') ||
      origin.startsWith('http://localhost:')
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  };
}

async function bootstrap() {
  await hydrateRuntimeSecrets();
  const neonHealth = await checkNeonHealth();
  if (neonHealth.connected) {
    await seedValidatedQuestionsToNeon();
  }

  const app = express();
  app.set('trust proxy', 1);

  const originChecker = getAllowedOriginChecker();
  app.use(
    cors({
      origin: originChecker,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: originChecker,
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  const roomManager = new RoomManager(io);
  const apiRateLimit = createRateLimiter(90, 60_000);
  const socketActionRateLimit = createRateLimiter(45, 5_000);

  // Latency & structured request logging middleware for /api/*
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    const ip = req.ip || 'unknown';
    if (!apiRateLimit(ip)) {
      res.status(429).json({ error: 'Demasiadas solicitudes. Intenta de nuevo en unos segundos.' });
      return;
    }
    res.on('finish', () => {
      const elapsedMs = Date.now() - start;
      void publishCloudWatchMetric('ApiResponseTimeMs', elapsedMs, 'Milliseconds');
      if (res.statusCode >= 500) {
        logStructured('error', 'api_server_error', {
          path: req.path,
          status: res.statusCode,
          elapsedMs,
        });
      }
    });
    next();
  });

  // ==================== REST API ROUTES ====================
  app.get('/api/health', async (_req, res) => {
    const dbStatus = await checkNeonHealth();
    const bedrock = getBedrockConfig();
    const cognito = getCognitoConfig();
    const secrets = getSecretsStatus();
    const stats = roomManager.getStats();

    res.json({
      status: 'ok',
      service: 'cloud-royale-server',
      environment: process.env.NODE_ENV || 'development',
      server: stats,
      integrations: {
        neonPostgres: dbStatus,
        amazonBedrock: bedrock,
        amazonCognito: cognito,
        awsSecretsManager: secrets,
        amazonCloudWatch: { active: isCloudWatchActive() },
        amazonS3Assets: {
          bucketConfigured: Boolean(process.env.AWS_S3_BUCKET?.trim()),
          cloudfrontUrl: process.env.AWS_CLOUDFRONT_URL?.trim() || null,
        },
      },
    });
  });

  const guestSchema = z.object({
    username: z.string().min(2).max(24),
    skinId: z.string().max(40).optional(),
  });

  app.post('/api/auth/guest', async (req, res) => {
    const parsed = guestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Nickname inválido (usa entre 2 y 18 caracteres).' });
      return;
    }
    try {
      const { token, session } = await createGuestSession({
        rawUsername: parsed.data.username,
        skinId: parsed.data.skinId,
      });
      res.json({
        token,
        player: {
          id: session.playerId,
          username: session.username,
          skinId: session.skinId,
          authProvider: session.authProvider,
        },
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'No se pudo crear la sesión.',
      });
    }
  });

  app.patch('/api/auth/skin', (req, res) => {
    const authHeader = req.headers.authorization;
    const schema = z.object({ skinId: z.string().min(1).max(40) });
    const parsed = schema.safeParse(req.body);
    if (!authHeader || !parsed.success) {
      res.status(401).json({ error: 'Sesión no válida.' });
      return;
    }
    const updated = updateSessionSkin(authHeader, parsed.data.skinId);
    if (!updated) {
      res.status(401).json({ error: 'Sesión expirada o inválida.' });
      return;
    }
    res.json({ skinId: updated.skinId });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listJoinableRooms() });
  });

  const validTabs = new Set<LeaderboardTab>([
    'global',
    'weekly',
    'victories',
    'accuracy',
    'aws',
    'score',
  ]);

  app.get('/api/leaderboard', async (req, res) => {
    const rawTab = String(req.query.tab || 'global') as LeaderboardTab;
    const tab: LeaderboardTab = validTabs.has(rawTab) ? rawTab : 'global';
    const data = await queryLeaderboard(tab);
    const persistent = data.databaseConfigured && !data.error;
    res.json({ tab, databaseConfigured: persistent,
      entries: persistent ? data.entries : roomManager.results.leaderboard(tab) });
  });

  app.get('/api/profile/:playerId', async (req, res) => {
    const playerId = req.params.playerId;
    if (!/^[0-9a-f-]{36}$/i.test(playerId)) {
      res.status(400).json({ error: 'ID de jugador inválido.' });
      return;
    }
    const data = await queryPlayerProfile(playerId);
    const persistent = data.databaseConfigured && !data.error;
    res.json({
      databaseConfigured: persistent,
      profile: persistent ? data.profile : roomManager.results.profile(playerId),
      practice: roomManager.results.lastPractice(playerId),
    });
  });

  const reportSchema = z.object({
    playerId: z.string(),
    username: z.string(),
    skinId: z.string(),
    isBot: z.boolean(),
    finalPosition: z.number().int().min(1),
    kills: z.number().int().min(0),
    score: z.number().int().min(0),
    correctAnswers: z.number().int().min(0),
    incorrectAnswers: z.number().int().min(0),
    accuracy: z.number().min(0).max(100),
    survivalTimeSec: z.number().min(0),
    categoryBreakdown: z.record(
      z.string(),
      z.object({ correct: z.number().int().min(0), total: z.number().int().min(0) })
    ),
  });

  app.post('/api/intelligence/report', async (req, res) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Autenticación requerida.' });
      return;
    }
    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Datos de partida inválidos.' });
      return;
    }
    const report = await generatePostMatchReport(parsed.data as MatchPlayerResult);
    res.json({ report });
  });

  const trainingTopicSchema = z.object({
    topic: z.enum([
      'aws_compute',
      'ai_bedrock',
      'aws_storage',
      'networking',
      'databases',
      'security',
      'math_logic',
      'devops_code',
      'architecture_scenario',
    ]),
  });

  app.post('/api/intelligence/training-scenario', async (req, res) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Autenticación requerida.' });
      return;
    }
    const parsed = trainingTopicSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Categoría de entrenamiento inválida.' });
      return;
    }
    const challenge = await generateBedrockTrainingScenario(
      parsed.data.topic as QuestionCategory | 'architecture_scenario'
    );
    res.json({ challenge });
  });

  // ==================== SOCKET.IO AUTH & EVENTS ====================
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    const session = verifyBearerToken(token);
    if (!session) {
      next(new Error('Sesión no autorizada. Registra un nickname primero.'));
      return;
    }
    socket.data.session = session;
    next();
  });

  const createRoomSchema = z.object({
    mode: z.enum(['competitive', 'training']).default('competitive'),
    botCount: z.number().int().min(1).max(7).optional(),
    skinId: z.string().max(40).optional(),
    topic: z.string().max(200).optional(),
  });

  const joinRoomSchema = z.object({
    roomCode: z.string().min(4).max(8),
    skinId: z.string().max(40).optional(),
  });

  const inputSchema = z.object({
    dx: z.number().min(-1.5).max(1.5),
    dy: z.number().min(-1.5).max(1.5),
    aimAngle: z.number().min(-10).max(10),
  });

  const abilitySchema = z.object({
    abilityId: z.enum(['shield_protection', 'cloudfront_dash']),
    aimAngle: z.number().min(-10).max(10),
  });

  const submitAnswerSchema = z.object({
    attemptId: z.string().min(4).max(64),
    answer: z.string().max(240),
  });

  io.on('connection', (socket) => {
    const session = socket.data.session as NonNullable<ReturnType<typeof verifyBearerToken>>;

    socket.on('room:create', (raw, cb) => {
      if (!socketActionRateLimit(socket.id)) return;
      const parsed = createRoomSchema.safeParse(raw ?? {});
      if (!parsed.success) {
        cb?.({ ok: false, error: 'Parámetros de sala inválidos.' });
        return;
      }
      const topicCheck = validateTopicInput(parsed.data.topic);
      if (!topicCheck.ok) {
        cb?.({ ok: false, error: topicCheck.error });
        return;
      }
      const room = roomManager.createRoom({
        socket,
        playerId: session.playerId,
        username: session.username,
        skinId: parsed.data.skinId || session.skinId,
        mode: parsed.data.mode,
        botCount: parsed.data.botCount,
        topic: topicCheck.topic || undefined,
      });
      cb?.({ ok: true, roomCode: room.roomCode });
      // Generation starts only after the ack so room creation is never delayed.
      roomManager.startTopicGeneration(room);
    });

    socket.on('room:quick_play', (raw, cb) => {
      if (!socketActionRateLimit(socket.id)) return;
      const skinId = typeof raw?.skinId === 'string' ? raw.skinId : session.skinId;
      const room = roomManager.quickJoinOrCreate({
        socket,
        playerId: session.playerId,
        username: session.username,
        skinId,
      });
      cb?.({ ok: true, roomCode: room.roomCode });
    });

    socket.on('room:join', (raw, cb) => {
      if (!socketActionRateLimit(socket.id)) return;
      const parsed = joinRoomSchema.safeParse(raw);
      if (!parsed.success) {
        cb?.({ ok: false, error: 'Código de sala inválido.' });
        return;
      }
      const res = roomManager.joinRoom({
        socket,
        roomCode: parsed.data.roomCode,
        playerId: session.playerId,
        username: session.username,
        skinId: parsed.data.skinId || session.skinId,
      });
      cb?.({ ok: res.ok, error: res.error, roomCode: res.room?.roomCode });
    });

    socket.on('room:ready', (raw) => {
      if (typeof raw?.ready === 'boolean') {
        roomManager.setReady(socket, raw.ready);
      }
    });

    socket.on('room:skin', (raw) => {
      if (typeof raw?.skinId === 'string') {
        roomManager.setSkin(socket, raw.skinId);
      }
    });

    socket.on('room:start', (_raw, cb) => {
      const res = roomManager.requestStartMatch(socket);
      cb?.(res);
    });

    socket.on('room:leave', () => {
      roomManager.leaveCurrentRoom(socket);
    });

    socket.on('player:input', (raw) => {
      const parsed = inputSchema.safeParse(raw);
      if (!parsed.success) return;
      roomManager.handlePlayerInput(socket, parsed.data);
    });

    socket.on('ability:use', (raw) => {
      if (!socketActionRateLimit(socket.id)) return;
      const parsed = abilitySchema.safeParse(raw);
      if (!parsed.success) return;
      roomManager.handleAbilityUse(socket, {
        abilityId: parsed.data.abilityId as CoreAbilityId,
        aimAngle: parsed.data.aimAngle,
      });
    });

    socket.on('duel:answer', (raw) => {
      if (!socketActionRateLimit(socket.id)) return;
      const parsed = submitAnswerSchema.safeParse(raw);
      if (!parsed.success) return;
      roomManager.handleSubmitAnswer(socket, parsed.data);
    });

    socket.on('chest:answer', (raw) => {
      if (!socketActionRateLimit(socket.id)) return;
      const parsed = submitAnswerSchema.safeParse(raw);
      if (parsed.success) roomManager.handleChestAnswer(socket, parsed.data);
    });

    socket.on('ping:rtt', (cb) => {
      if (typeof cb === 'function') cb(Date.now());
    });

    socket.on('disconnect', () => {
      roomManager.leaveCurrentRoom(socket, true);
    });
  });

  // ==================== VITE DEV / PROD STATIC SERVING ====================
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--preview');
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    logStructured('info', 'server_listening', {
      port: PORT,
      env: process.env.NODE_ENV || 'development',
      neonConfigured: neonHealth.configured,
      bedrockConfigured: getBedrockConfig().configured,
    });
  });
}

bootstrap().catch((err) => {
  logStructured('error', 'server_boot_failed', {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
