# Cloud Royale: The Last Architect — Technical Design (Kiro)

## Overview

The browser renders Sector Zero while the server simulates each match. Both use the same map and game rules.

## Architecture

### Shared Domain Architecture
- `shared/mapData.ts` defines the authoritative 2400×2400 world geometry, 9 regions, obstacles, supply chests, portals, crystals, and circle-vs-rect collision math shared between Three.js client and Node.js server.
- `shared/rules.ts` encapsulates pure deterministic rules: ability costs/cooldowns, shield absorption, 5-phase + sudden-death Digital Storm interpolation, scoring caps, and nickname sanitization.
- `shared/questionBank.ts` stores verified Spanish technical questions, deterministic math generators, and `toClientQuestion()` answer-stripping.

## Components and Interfaces

### Real-Time Multiplayer Simulation
- Authoritative Express + Socket.IO server (`server.ts`, `server/game/roomManager.ts`) ticks active matches at 20Hz in RAM (never writing movement ticks to PostgreSQL).
- Client (`src/game3d/Arena3DCanvas.tsx`) renders independently with client-side prediction/reconciliation, remote interpolation, pooled particles, and a non-React tick bus decoupling HUD renders from Three.js frames.

### AWS & Neon Integration Boundaries
- **Neon PostgreSQL**: `server/db/client.ts` & `server/db/schema.ts` (7 tables, versioned SQL migration in `drizzle/`). Strictly server-side via `process.env.DATABASE_URL`.
- **Amazon Bedrock**: `server/aws/cloudIntelligenceEngine.ts` via `@aws-sdk/client-bedrock-runtime` for post-match reports and training scenarios (never in the live competitive duel validation loop).
- **AWS Secrets Manager & CloudWatch**: `server/aws/secretsManager.ts` and `server/aws/cloudwatch.ts` using IAM Roles in production.

## Data Models

`shared/types.ts` defines `RoomStatePayload` for the lobby, `MatchTickPayload` for the arena and `MatchFinishedPayload` for final standings. `QuestionRecord` contains the solution. `ClientQuestionPayload` carries the question shown during a match.

## Correctness Properties

### Property 1: Private answers

For each duel, the initial question payload must omit both the correct answer and the explanation.

**Validates: Requirements 2.1**

## Error Handling

If a Neon query fails, the API uses session results. If Bedrock is unavailable, the server uses the local question bank and a deterministic report.

## Testing Strategy

`npm test` covers rules, rooms, geometry and character animation. `npm run test:network` exercises the API and sockets locally. `npm run test:network -- --royale` runs the 30-player match to completion.
