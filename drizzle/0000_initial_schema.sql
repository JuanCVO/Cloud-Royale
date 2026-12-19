-- Cloud Royale: The Last Architect — Initial Neon PostgreSQL Migration
-- Version: 0000_initial_schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS "players" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "username" text NOT NULL,
  "avatar" text DEFAULT 'arctic' NOT NULL,
  "cognito_sub" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "players_username_idx" ON "players" ("username");
CREATE UNIQUE INDEX IF NOT EXISTS "players_cognito_sub_idx" ON "players" ("cognito_sub");

CREATE TABLE IF NOT EXISTS "player_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE CASCADE,
  "token_hash" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "player_sessions_token_hash_idx" ON "player_sessions" ("token_hash");
CREATE INDEX IF NOT EXISTS "player_sessions_player_id_idx" ON "player_sessions" ("player_id");

CREATE TABLE IF NOT EXISTS "questions" (
  "id" text PRIMARY KEY NOT NULL,
  "category" text NOT NULL,
  "subcategory" text NOT NULL,
  "difficulty" text NOT NULL,
  "question_type" text NOT NULL,
  "question_text" text NOT NULL,
  "options" jsonb,
  "correct_answer" text NOT NULL,
  "explanation" text NOT NULL,
  "source_url" text NOT NULL,
  "time_limit" integer DEFAULT 15 NOT NULL,
  "energy_reward" integer DEFAULT 20 NOT NULL,
  "validated" boolean DEFAULT true NOT NULL,
  "active" boolean DEFAULT true NOT NULL
);

CREATE INDEX IF NOT EXISTS "questions_category_idx" ON "questions" ("category");
CREATE INDEX IF NOT EXISTS "questions_difficulty_idx" ON "questions" ("difficulty");

CREATE TABLE IF NOT EXISTS "matches" (
  "id" uuid PRIMARY KEY NOT NULL,
  "room_code" text NOT NULL,
  "map_version" text NOT NULL,
  "status" text DEFAULT 'finished' NOT NULL,
  "winner_id" uuid REFERENCES "players"("id") ON DELETE SET NULL,
  "started_at" timestamp with time zone NOT NULL,
  "ended_at" timestamp with time zone NOT NULL,
  "duration" integer NOT NULL
);

CREATE INDEX IF NOT EXISTS "matches_ended_at_idx" ON "matches" ("ended_at");
CREATE INDEX IF NOT EXISTS "matches_room_code_idx" ON "matches" ("room_code");

CREATE TABLE IF NOT EXISTS "match_players" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "match_id" uuid NOT NULL REFERENCES "matches"("id") ON DELETE CASCADE,
  "player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE CASCADE,
  "final_position" integer NOT NULL,
  "kills" integer DEFAULT 0 NOT NULL,
  "score" integer DEFAULT 0 NOT NULL,
  "correct_answers" integer DEFAULT 0 NOT NULL,
  "incorrect_answers" integer DEFAULT 0 NOT NULL,
  "survival_time" integer DEFAULT 0 NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "match_players_match_player_uq" ON "match_players" ("match_id", "player_id");
CREATE INDEX IF NOT EXISTS "match_players_player_id_idx" ON "match_players" ("player_id");

CREATE TABLE IF NOT EXISTS "question_attempts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "match_id" uuid NOT NULL REFERENCES "matches"("id") ON DELETE CASCADE,
  "player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE CASCADE,
  "question_id" text NOT NULL,
  "category" text DEFAULT 'aws_compute' NOT NULL,
  "is_correct" boolean NOT NULL,
  "response_time" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "question_attempts_player_idx" ON "question_attempts" ("player_id");
CREATE INDEX IF NOT EXISTS "question_attempts_match_idx" ON "question_attempts" ("match_id");
CREATE INDEX IF NOT EXISTS "question_attempts_category_idx" ON "question_attempts" ("category");

CREATE TABLE IF NOT EXISTS "player_stats" (
  "player_id" uuid PRIMARY KEY NOT NULL REFERENCES "players"("id") ON DELETE CASCADE,
  "matches_played" integer DEFAULT 0 NOT NULL,
  "victories" integer DEFAULT 0 NOT NULL,
  "total_kills" integer DEFAULT 0 NOT NULL,
  "total_score" integer DEFAULT 0 NOT NULL,
  "correct_answers" integer DEFAULT 0 NOT NULL,
  "incorrect_answers" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "player_stats_total_score_idx" ON "player_stats" ("total_score" DESC);
CREATE INDEX IF NOT EXISTS "player_stats_victories_idx" ON "player_stats" ("victories" DESC);
