import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const players = pgTable(
  'players',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: text('username').notNull(),
    avatar: text('avatar').notNull().default('arctic'),
    cognitoSub: text('cognito_sub'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('players_username_idx').on(table.username),
    uniqueIndex('players_cognito_sub_idx').on(table.cognitoSub),
  ]
);

export const playerSessions = pgTable(
  'player_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('player_sessions_token_hash_idx').on(table.tokenHash),
    index('player_sessions_player_id_idx').on(table.playerId),
  ]
);

export const questions = pgTable(
  'questions',
  {
    id: text('id').primaryKey(),
    category: text('category').notNull(),
    subcategory: text('subcategory').notNull(),
    difficulty: text('difficulty').notNull(),
    questionType: text('question_type').notNull(),
    questionText: text('question_text').notNull(),
    options: jsonb('options').$type<string[] | null>(),
    correctAnswer: text('correct_answer').notNull(),
    explanation: text('explanation').notNull(),
    sourceUrl: text('source_url').notNull(),
    timeLimit: integer('time_limit').notNull().default(15),
    energyReward: integer('energy_reward').notNull().default(20),
    validated: boolean('validated').notNull().default(true),
    active: boolean('active').notNull().default(true),
  },
  (table) => [
    index('questions_category_idx').on(table.category),
    index('questions_difficulty_idx').on(table.difficulty),
  ]
);

export const matches = pgTable(
  'matches',
  {
    id: uuid('id').primaryKey(),
    roomCode: text('room_code').notNull(),
    mapVersion: text('map_version').notNull(),
    status: text('status').notNull().default('finished'),
    winnerId: uuid('winner_id').references(() => players.id, { onDelete: 'set null' }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    duration: integer('duration').notNull(),
  },
  (table) => [
    index('matches_ended_at_idx').on(table.endedAt),
    index('matches_room_code_idx').on(table.roomCode),
  ]
);

export const matchPlayers = pgTable(
  'match_players',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    finalPosition: integer('final_position').notNull(),
    kills: integer('kills').notNull().default(0),
    score: integer('score').notNull().default(0),
    correctAnswers: integer('correct_answers').notNull().default(0),
    incorrectAnswers: integer('incorrect_answers').notNull().default(0),
    survivalTime: integer('survival_time').notNull().default(0),
  },
  (table) => [
    uniqueIndex('match_players_match_player_uq').on(table.matchId, table.playerId),
    index('match_players_player_id_idx').on(table.playerId),
  ]
);

export const questionAttempts = pgTable(
  'question_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    questionId: text('question_id').notNull(),
    category: text('category').notNull().default('aws_compute'),
    isCorrect: boolean('is_correct').notNull(),
    responseTime: integer('response_time').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('question_attempts_player_idx').on(table.playerId),
    index('question_attempts_match_idx').on(table.matchId),
    index('question_attempts_category_idx').on(table.category),
  ]
);

export const playerStats = pgTable(
  'player_stats',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => players.id, { onDelete: 'cascade' }),
    matchesPlayed: integer('matches_played').notNull().default(0),
    victories: integer('victories').notNull().default(0),
    totalKills: integer('total_kills').notNull().default(0),
    totalScore: integer('total_score').notNull().default(0),
    correctAnswers: integer('correct_answers').notNull().default(0),
    incorrectAnswers: integer('incorrect_answers').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('player_stats_total_score_idx').on(table.totalScore),
    index('player_stats_victories_idx').on(table.victories),
  ]
);
