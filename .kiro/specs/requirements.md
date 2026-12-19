# Requirements Document

## Introduction

Cloud Royale: The Last Architect is an AWS cloud-native educational 3D Battle Royale web game built for Kirothon. Players explore **THE CLOUD NEXUS — SECTOR ZERO** (`2400 × 2400` px), find supply chests, and race to answer AWS, AI, programming, math, and security questions while surviving the storm.

## Glossary

- **HP** represents the health remaining after the shield has absorbed damage.
- A **spawn** is a player's starting position in Sector Zero.

## Requirements

### Requirement 1: REQ-01 World Map

**User Story:** As a player, I want distinct districts and resources to plan my route.

#### Acceptance Criteria

- **1.1** 75×75 tilemap (32×32 px tiles) divided into 9 visually distinct connected regions (Compute City, Bedrock Lab, Storage Valley, Network District, Cloud Nexus, Database City, Security Fortress, Logic Arena, DevOps Factory) with 28 single-use supply chests, 30 spawns, 8 healing stations, 4 paired portals, and energy crystals.

### Requirement 2: REQ-02 Knowledge duels

**User Story:** As a rival, I want both players to have one chance to solve the same question.

#### Acceptance Criteria

- **2.1** Nearby players with line of sight receive one shared question and one attempt each. The server grades answers and withholds the solution until the duel ends.

### Requirement 3: REQ-03 Combat

**User Story:** As a player, I want the result of an encounter to depend on my answers and remaining resources.

#### Acceptance Criteria

- **3.1** The first correct answer deals 35 damage, absorbed by shield before HP. If neither player answers correctly, neither takes duel damage. Chests restore HP, shield and energy only after a correct answer. Both chests and duels use beginner questions with three choices and a 15-second timer. Players can reinforce a shield or dash between duels. The last survivor wins.

### Requirement 4: REQ-04 Multiplayer & Training

**User Story:** As a participant, I want to join friends or practice against bots.

#### Acceptance Criteria

- **4.1** Real Socket.IO rooms (6-char codes, 2–30 players, lobby, ready checks, 20Hz authoritative server tick, spectator mode, reconnect window) plus solo Training Mode with clearly identified `[BOT]` opponents that never alter the competitive leaderboard.

### Requirement 5: REQ-05 Persistence & Leaderboard

**User Story:** As a competitor, I want to compare my results across matches.

#### Acceptance Criteria

- **5.1** Session standings with optional Neon PostgreSQL + Drizzle ORM for transactional, idempotent competitive match persistence and 6 leaderboard classifications (Global, Weekly, Victories, Accuracy, AWS, Total Score).

### Requirement 6: REQ-06 AWS Cloud-Native Services

**User Story:** As an operator, I want the deployment and service integrations to be defined in code.

#### Acceptance Criteria

- **6.1** Amazon EC2 (Docker + Nginx WSS), AWS Amplify Hosting, Amazon S3 + CloudFront OAC, Amazon Bedrock (`Cloud Intelligence Engine`), Amazon CloudWatch, AWS Lambda, Amazon Cognito, AWS Secrets Manager, and AWS CDK IaC.
