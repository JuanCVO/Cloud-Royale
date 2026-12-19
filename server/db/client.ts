import { neon, Pool } from '@neondatabase/serverless';
import { drizzle as drizzleHttp } from 'drizzle-orm/neon-http';
import { drizzle as drizzleServerless } from 'drizzle-orm/neon-serverless';
import { desc, eq, gte, sql } from 'drizzle-orm';
import * as schema from './schema';
import type { LeaderboardEntry, LeaderboardTab, MatchPlayerResult } from '../../shared/types';
import { computeArchitectTier } from '../../shared/rules';
import { VALIDATED_QUESTION_BANK } from '../../shared/questionBank';
import { logStructured, publishCloudWatchMetric } from '../aws/cloudwatch';

export interface NeonConnectionStatus {
  configured: boolean;
  connected: boolean;
  error?: string;
}

let cachedPool: Pool | null = null;
let lastDbError: string | null = null;

export function isNeonConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith('postgres://') || url.startsWith('postgresql://')));
}

export function getNeonHttpDb() {
  if (!isNeonConfigured()) return null;
  const sqlClient = neon(process.env.DATABASE_URL!);
  return drizzleHttp(sqlClient, { schema });
}

export function getNeonTransactionalDb() {
  if (!isNeonConfigured()) return null;
  if (!cachedPool) {
    cachedPool = new Pool({ connectionString: process.env.DATABASE_URL! });
  }
  return drizzleServerless(cachedPool, { schema });
}

export async function checkNeonHealth(): Promise<NeonConnectionStatus> {
  if (!isNeonConfigured()) {
    return { configured: false, connected: false };
  }
  try {
    const db = getNeonHttpDb();
    if (!db) return { configured: false, connected: false };
    await db.execute(sql`SELECT 1`);
    lastDbError = null;
    return { configured: true, connected: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Neon connection failed';
    lastDbError = msg;
    logStructured('error', 'neon_health_error', { message: msg });
    await publishCloudWatchMetric('NeonConnectionErrors', 1, 'Count');
    return { configured: true, connected: false, error: msg };
  }
}

export async function seedValidatedQuestionsToNeon(): Promise<number> {
  const db = getNeonHttpDb();
  if (!db) return 0;
  try {
    let inserted = 0;
    for (const q of VALIDATED_QUESTION_BANK) {
      await db
        .insert(schema.questions)
        .values({
          id: q.id,
          category: q.category,
          subcategory: q.subcategory,
          difficulty: q.difficulty,
          questionType: q.questionType,
          questionText: q.questionText,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          sourceUrl: q.sourceUrl,
          timeLimit: q.timeLimit,
          energyReward: q.energyReward,
          validated: q.validated,
          active: q.active,
        })
        .onConflictDoNothing({ target: schema.questions.id });
      inserted++;
    }
    return inserted;
  } catch (err) {
    logStructured('warn', 'neon_seed_questions_error', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return 0;
  }
}

export async function upsertPlayerInNeon(params: {
  id: string;
  username: string;
  avatar: string;
}): Promise<{ id: string; username: string; avatar: string } | null> {
  const db = getNeonHttpDb();
  if (!db) return null;
  try {
    const existing = await db
      .select()
      .from(schema.players)
      .where(eq(schema.players.username, params.username))
      .limit(1);

    if (existing.length > 0) {
      const player = existing[0];
      await db
        .update(schema.players)
        .set({ avatar: params.avatar })
        .where(eq(schema.players.id, player.id));
      return { id: player.id, username: player.username, avatar: params.avatar };
    }

    const [created] = await db
      .insert(schema.players)
      .values({
        id: params.id,
        username: params.username,
        avatar: params.avatar,
      })
      .returning();

    await db
      .insert(schema.playerStats)
      .values({ playerId: created.id })
      .onConflictDoNothing({ target: schema.playerStats.playerId });

    return { id: created.id, username: created.username, avatar: created.avatar };
  } catch (err) {
    logStructured('error', 'neon_upsert_player_error', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    await publishCloudWatchMetric('NeonConnectionErrors', 1, 'Count');
    return null;
  }
}

export async function saveSessionTokenInNeon(params: {
  playerId: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<void> {
  const db = getNeonHttpDb();
  if (!db) return;
  try {
    await db
      .insert(schema.playerSessions)
      .values({
        playerId: params.playerId,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      })
      .onConflictDoNothing({ target: schema.playerSessions.tokenHash });
  } catch (err) {
    logStructured('warn', 'neon_save_session_error', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}

export interface PersistMatchInput {
  matchId: string;
  roomCode: string;
  mapVersion: string;
  winnerId: string | null;
  startedAt: Date;
  endedAt: Date;
  durationSec: number;
  standings: MatchPlayerResult[];
  attempts: Array<{
    playerId: string;
    questionId: string;
    category: string;
    isCorrect: boolean;
    responseTimeMs: number;
  }>;
}

/**
 * Transactionally and idempotently persists competitive match results to Neon PostgreSQL.
 * Training matches with bots MUST NEVER call this function.
 */
export async function persistCompetitiveMatchResult(
  input: PersistMatchInput
): Promise<boolean> {
  const db = getNeonTransactionalDb();
  if (!db) return false;

  const humanStandings = input.standings.filter((s) => !s.isBot);
  if (humanStandings.length === 0) return false;

  try {
    await db.transaction(async (tx) => {
      // Idempotency guard: if match already persisted, skip cleanly
      const existing = await tx
        .select({ id: schema.matches.id })
        .from(schema.matches)
        .where(eq(schema.matches.id, input.matchId))
        .limit(1);

      if (existing.length > 0) {
        return;
      }

      const validWinnerId = humanStandings.some((s) => s.playerId === input.winnerId)
        ? input.winnerId
        : null;

      await tx.insert(schema.matches).values({
        id: input.matchId,
        roomCode: input.roomCode,
        mapVersion: input.mapVersion,
        status: 'finished',
        winnerId: validWinnerId,
        startedAt: input.startedAt,
        endedAt: input.endedAt,
        duration: input.durationSec,
      });

      for (const s of humanStandings) {
        await tx
          .insert(schema.matchPlayers)
          .values({
            matchId: input.matchId,
            playerId: s.playerId,
            finalPosition: s.finalPosition,
            kills: s.kills,
            score: s.score,
            correctAnswers: s.correctAnswers,
            incorrectAnswers: s.incorrectAnswers,
            survivalTime: s.survivalTimeSec,
          })
          .onConflictDoNothing();

        const isVictory = s.finalPosition === 1 ? 1 : 0;

        await tx
          .insert(schema.playerStats)
          .values({
            playerId: s.playerId,
            matchesPlayed: 1,
            victories: isVictory,
            totalKills: s.kills,
            totalScore: s.score,
            correctAnswers: s.correctAnswers,
            incorrectAnswers: s.incorrectAnswers,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: schema.playerStats.playerId,
            set: {
              matchesPlayed: sql`${schema.playerStats.matchesPlayed} + 1`,
              victories: sql`${schema.playerStats.victories} + ${isVictory}`,
              totalKills: sql`${schema.playerStats.totalKills} + ${s.kills}`,
              totalScore: sql`${schema.playerStats.totalScore} + ${s.score}`,
              correctAnswers: sql`${schema.playerStats.correctAnswers} + ${s.correctAnswers}`,
              incorrectAnswers: sql`${schema.playerStats.incorrectAnswers} + ${s.incorrectAnswers}`,
              updatedAt: new Date(),
            },
          });
      }

      const humanIds = new Set(humanStandings.map((h) => h.playerId));
      const humanAttempts = input.attempts.filter((a) => humanIds.has(a.playerId));
      if (humanAttempts.length > 0) {
        await tx.insert(schema.questionAttempts).values(
          humanAttempts.map((a) => ({
            matchId: input.matchId,
            playerId: a.playerId,
            questionId: a.questionId,
            category: a.category,
            isCorrect: a.isCorrect,
            responseTime: a.responseTimeMs,
          }))
        );
      }
    });

    logStructured('info', 'neon_match_persisted', {
      matchId: input.matchId,
      players: humanStandings.length,
    });
    return true;
  } catch (err) {
    logStructured('error', 'neon_persist_match_error', {
      matchId: input.matchId,
      message: err instanceof Error ? err.message : 'Transaction failed',
    });
    await publishCloudWatchMetric('NeonConnectionErrors', 1, 'Count');
    return false;
  }
}

export async function queryLeaderboard(tab: LeaderboardTab): Promise<{
  databaseConfigured: boolean;
  entries: LeaderboardEntry[];
  error?: string;
}> {
  if (!isNeonConfigured()) {
    return { databaseConfigured: false, entries: [] };
  }

  const db = getNeonHttpDb();
  if (!db) {
    return { databaseConfigured: false, entries: [] };
  }

  try {
    if (tab === 'weekly') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const rows = await db
        .select({
          playerId: schema.players.id,
          username: schema.players.username,
          avatar: schema.players.avatar,
          victories: sql<number>`coalesce(sum(case when ${schema.matchPlayers.finalPosition} = 1 then 1 else 0 end), 0)::int`,
          kills: sql<number>`coalesce(sum(${schema.matchPlayers.kills}), 0)::int`,
          score: sql<number>`coalesce(sum(${schema.matchPlayers.score}), 0)::int`,
          correct: sql<number>`coalesce(sum(${schema.matchPlayers.correctAnswers}), 0)::int`,
          incorrect: sql<number>`coalesce(sum(${schema.matchPlayers.incorrectAnswers}), 0)::int`,
          matchesPlayed: sql<number>`count(${schema.matchPlayers.id})::int`,
        })
        .from(schema.matchPlayers)
        .innerJoin(schema.matches, eq(schema.matchPlayers.matchId, schema.matches.id))
        .innerJoin(schema.players, eq(schema.matchPlayers.playerId, schema.players.id))
        .where(gte(schema.matches.endedAt, weekAgo))
        .groupBy(schema.players.id)
        .orderBy(desc(sql`coalesce(sum(${schema.matchPlayers.score}), 0)`))
        .limit(50);

      return {
        databaseConfigured: true,
        entries: rows.map((r, i) => {
          const totalQ = r.correct + r.incorrect;
          return {
            rank: i + 1,
            playerId: r.playerId,
            username: r.username,
            avatar: r.avatar,
            tier: computeArchitectTier(r.score),
            victories: r.victories,
            kills: r.kills,
            accuracy: totalQ > 0 ? Math.round((r.correct / totalQ) * 100) : 0,
            score: r.score,
            matchesPlayed: r.matchesPlayed,
          };
        }),
      };
    }

    if (tab === 'aws') {
      const rows = await db
        .select({
          playerId: schema.players.id,
          username: schema.players.username,
          avatar: schema.players.avatar,
          awsCorrect: sql<number>`coalesce(sum(case when ${schema.questionAttempts.isCorrect} then 1 else 0 end), 0)::int`,
          awsTotal: sql<number>`count(${schema.questionAttempts.id})::int`,
          victories: schema.playerStats.victories,
          kills: schema.playerStats.totalKills,
          score: schema.playerStats.totalScore,
          matchesPlayed: schema.playerStats.matchesPlayed,
        })
        .from(schema.questionAttempts)
        .innerJoin(schema.players, eq(schema.questionAttempts.playerId, schema.players.id))
        .leftJoin(schema.playerStats, eq(schema.players.id, schema.playerStats.playerId))
        .where(
          sql`${schema.questionAttempts.category} IN ('aws_compute', 'ai_bedrock', 'aws_storage', 'networking', 'security')`
        )
        .groupBy(schema.players.id, schema.playerStats.playerId)
        .orderBy(desc(sql`coalesce(sum(case when ${schema.questionAttempts.isCorrect} then 1 else 0 end), 0)`))
        .limit(50);

      return {
        databaseConfigured: true,
        entries: rows.map((r, i) => ({
          rank: i + 1,
          playerId: r.playerId,
          username: r.username,
          avatar: r.avatar,
          tier: computeArchitectTier(r.score ?? 0),
          victories: r.victories ?? 0,
          kills: r.kills ?? 0,
          accuracy: r.awsTotal > 0 ? Math.round((r.awsCorrect / r.awsTotal) * 100) : 0,
          score: r.score ?? 0,
          matchesPlayed: r.matchesPlayed ?? 0,
          awsCorrect: r.awsCorrect,
        })),
      };
    }

    const orderExpr =
      tab === 'victories'
        ? desc(schema.playerStats.victories)
        : tab === 'accuracy'
          ? desc(
              sql`case when (${schema.playerStats.correctAnswers} + ${schema.playerStats.incorrectAnswers}) > 0 then (${schema.playerStats.correctAnswers}::float / (${schema.playerStats.correctAnswers} + ${schema.playerStats.incorrectAnswers})) else 0 end`
            )
          : desc(schema.playerStats.totalScore);

    const rows = await db
      .select({
        playerId: schema.players.id,
        username: schema.players.username,
        avatar: schema.players.avatar,
        matchesPlayed: schema.playerStats.matchesPlayed,
        victories: schema.playerStats.victories,
        totalKills: schema.playerStats.totalKills,
        totalScore: schema.playerStats.totalScore,
        correctAnswers: schema.playerStats.correctAnswers,
        incorrectAnswers: schema.playerStats.incorrectAnswers,
      })
      .from(schema.playerStats)
      .innerJoin(schema.players, eq(schema.playerStats.playerId, schema.players.id))
      .orderBy(orderExpr, desc(schema.playerStats.totalScore))
      .limit(50);

    return {
      databaseConfigured: true,
      entries: rows.map((r, i) => {
        const totalQ = r.correctAnswers + r.incorrectAnswers;
        return {
          rank: i + 1,
          playerId: r.playerId,
          username: r.username,
          avatar: r.avatar,
          tier: computeArchitectTier(r.totalScore),
          victories: r.victories,
          kills: r.totalKills,
          accuracy: totalQ > 0 ? Math.round((r.correctAnswers / totalQ) * 100) : 0,
          score: r.totalScore,
          matchesPlayed: r.matchesPlayed,
        };
      }),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Leaderboard query failed';
    logStructured('error', 'neon_leaderboard_error', { tab, message: msg });
    await publishCloudWatchMetric('NeonConnectionErrors', 1, 'Count');
    return { databaseConfigured: true, entries: [], error: msg };
  }
}

export async function queryPlayerProfile(playerId: string) {
  if (!isNeonConfigured()) {
    return { databaseConfigured: false, profile: null };
  }
  const db = getNeonHttpDb();
  if (!db) return { databaseConfigured: false, profile: null };

  try {
    const rows = await db
      .select({
        playerId: schema.players.id,
        username: schema.players.username,
        avatar: schema.players.avatar,
        createdAt: schema.players.createdAt,
        matchesPlayed: schema.playerStats.matchesPlayed,
        victories: schema.playerStats.victories,
        totalKills: schema.playerStats.totalKills,
        totalScore: schema.playerStats.totalScore,
        correctAnswers: schema.playerStats.correctAnswers,
        incorrectAnswers: schema.playerStats.incorrectAnswers,
      })
      .from(schema.players)
      .leftJoin(schema.playerStats, eq(schema.players.id, schema.playerStats.playerId))
      .where(eq(schema.players.id, playerId))
      .limit(1);

    if (rows.length === 0) {
      return { databaseConfigured: true, profile: null };
    }

    const r = rows[0];
    const totalQ = (r.correctAnswers ?? 0) + (r.incorrectAnswers ?? 0);
    return {
      databaseConfigured: true,
      profile: {
        playerId: r.playerId,
        username: r.username,
        avatar: r.avatar,
        createdAt: r.createdAt,
        tier: computeArchitectTier(r.totalScore ?? 0),
        matchesPlayed: r.matchesPlayed ?? 0,
        victories: r.victories ?? 0,
        totalKills: r.totalKills ?? 0,
        totalScore: r.totalScore ?? 0,
        correctAnswers: r.correctAnswers ?? 0,
        incorrectAnswers: r.incorrectAnswers ?? 0,
        accuracy: totalQ > 0 ? Math.round(((r.correctAnswers ?? 0) / totalQ) * 100) : 0,
      },
    };
  } catch (err) {
    logStructured('error', 'neon_profile_error', {
      playerId,
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return { databaseConfigured: true, profile: null, error: lastDbError ?? undefined };
  }
}
