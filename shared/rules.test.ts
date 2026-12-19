import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_DATA,
  PLAYER_RADIUS,
  getRegionAt,
  isPointBlockedByObstacles,
  resolveCircleMapCollision,
} from './mapData';
import {
  ABILITIES,
  MAX_SCORE_FROM_QUESTIONS_PER_MATCH,
  applyDamageWithShield,
  calculateMatchScore,
  computeStormState,
  generateRoomCode,
  isOutsideStorm,
  normalizeMoveVector,
  sanitizeNickname,
} from './rules';
import {
  VALIDATED_QUESTION_BANK,
  generateDeterministicMathQuestion,
  gradeQuestionAnswer,
  selectDuelQuestion,
  toClientQuestion,
} from './questionBank';
import {
  WORLD_3D_DEPTH,
  WORLD_3D_WIDTH,
  aimAngleToYaw3D,
  groundHeightAt,
  toServer2D,
  toWorld3D,
} from './world3d';

test('Map Sector Zero has 9 regions, 28 chests, 30 spawns, 8 heals, 4 portals, and unblocked spawns', () => {
  assert.equal(MAP_DATA.worldWidth, 2400);
  assert.equal(MAP_DATA.worldHeight, 2400);
  assert.equal(MAP_DATA.tileSize, 32);
  assert.equal(MAP_DATA.regions.length, 9);
  assert.equal(MAP_DATA.chests.length, 28);
  assert.equal(MAP_DATA.spawnPoints.length, 30);
  assert.equal(MAP_DATA.healingStations.length, 8);
  assert.equal(MAP_DATA.portals.length, 4);

  // Every spawn point must be completely clear of obstacles
  for (const sp of MAP_DATA.spawnPoints) {
    for (const other of MAP_DATA.spawnPoints) {
      if (other !== sp) assert.ok(Math.hypot(sp.x - other.x, sp.y - other.y) > 260);
    }
    assert.ok(MAP_DATA.chests.every(c => Math.hypot(c.x - sp.x, c.y - sp.y) > 80));
    assert.equal(
      isPointBlockedByObstacles(sp.x, sp.y, PLAYER_RADIUS + 8),
      false,
      `Spawn point ${sp.id} in ${sp.regionId} should not collide with obstacles`
    );
  }

  // Every chest must be reachable (not trapped inside a wall)
  for (const term of MAP_DATA.chests) {
    assert.equal(
      isPointBlockedByObstacles(term.x, term.y, 12),
      false,
      `Terminal ${term.id} should not overlap an obstacle`
    );
  }
});

test('Map region lookup and collision resolution keep entities outside obstacles and within bounds', () => {
  assert.equal(getRegionAt(200, 200).id, 'compute_city');
  assert.equal(getRegionAt(1200, 1200).id, 'cloud_nexus');
  assert.equal(getRegionAt(2100, 2100).id, 'devops_factory');

  const clamped = resolveCircleMapCollision(-50, 2500, PLAYER_RADIUS);
  assert.ok(clamped.x >= 32 + PLAYER_RADIUS);
  assert.ok(clamped.y <= 2400 - 32 - PLAYER_RADIUS);
  assert.equal(clamped.collided, true);

  // Inside Compute City obstacle cc-1 (112..240, 112..176)
  const pushed = resolveCircleMapCollision(120, 140, PLAYER_RADIUS);
  assert.equal(pushed.collided, true);
  assert.equal(isPointBlockedByObstacles(pushed.x, pushed.y, PLAYER_RADIUS - 0.5), false);
});

test('Shield absorbs damage before HP and clamps cleanly at 0', () => {
  const r1 = applyDamageWithShield(100, 30, 15);
  assert.equal(r1.hp, 100);
  assert.equal(r1.shield, 15);
  assert.equal(r1.absorbed, 15);
  assert.equal(r1.hpDamage, 0);

  const r2 = applyDamageWithShield(100, 15, 35);
  assert.equal(r2.hp, 80);
  assert.equal(r2.shield, 0);
  assert.equal(r2.absorbed, 15);
  assert.equal(r2.hpDamage, 20);

  const r3 = applyDamageWithShield(10, 0, 50);
  assert.equal(r3.hp, 0);
});

test('Digital Storm interpolates smoothly across phases and enters sudden death after 300s', () => {
  const s0 = computeStormState(0);
  assert.equal(s0.currentRadius, 1750);
  assert.equal(s0.damagePerSecond, 0);
  // All spawn points must start inside initial storm circle
  for (const sp of MAP_DATA.spawnPoints) {
    assert.equal(isOutsideStorm(sp.x, sp.y, s0), false);
  }

  const sMid = computeStormState(90); // Midpoint of phase 1 (60..120: 1750 -> 1100)
  assert.equal(sMid.currentRadius, 1425);
  assert.equal(sMid.damagePerSecond, 2);

  const sEnd = computeStormState(305);
  assert.equal(sEnd.suddenDeath, true);
  assert.ok(sEnd.damagePerSecond >= 12);
  assert.ok(sEnd.currentRadius < 160);
});

test('Scoring enforces placement, kills, and anti-exploitation question score cap', () => {
  const winnerScore = calculateMatchScore({
    finalPosition: 1,
    kills: 3,
    questionScoreAccumulated: 9999,
  });
  assert.equal(winnerScore, 500 + 150 + MAX_SCORE_FROM_QUESTIONS_PER_MATCH);

  const secondPlace = calculateMatchScore({
    finalPosition: 2,
    kills: 1,
    questionScoreAccumulated: 60,
  });
  assert.equal(secondPlace, 300 + 50 + 60);
});

test('Client question payload never leaks correctAnswer or explanation', () => {
  const q = VALIDATED_QUESTION_BANK[0];
  const payload = toClientQuestion({
    question: q,
    attemptId: 'att-1',
    now: 1000,
  }) as unknown as Record<string, unknown>;

  assert.equal('correctAnswer' in payload, false);
  assert.equal('explanation' in payload, false);
  assert.equal(payload.questionId, q.id);
});

test('Deterministic math generator and answer grading work accurately', () => {
  const m = generateDeterministicMathQuestion(42);
  assert.equal(m.questionType, 'numeric');
  assert.equal(gradeQuestionAnswer(m, m.correctAnswer), true);
  assert.equal(gradeQuestionAnswer(m, '999999'), false);
  assert.equal(ABILITIES.lambda_strike.implementedInCore, false);
  assert.equal(ABILITIES.logic_burst.implementedInCore, false);
});

test('Nickname sanitization, room codes, and diagonal movement normalization', () => {
  assert.equal(sanitizeNickname('  <script>Neo_1!</script>  '), 'scriptNeo_1script');
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  const v = normalizeMoveVector(1, 1);
  assert.ok(Math.abs(Math.hypot(v.nx, v.ny) - 1) < 0.001);
});

test('3D Sector Zero mapping produces exact 120x120 world units and lossless round-trip coordinates', () => {
  assert.equal(WORLD_3D_WIDTH, 120);
  assert.equal(WORLD_3D_DEPTH, 120);

  // Center of 2400x2400 maps to (0, y>0, 0) on the raised Cloud Nexus dais
  const center = toWorld3D(1200, 1200);
  assert.equal(center.x, 0);
  assert.equal(center.z, 0);
  assert.ok(center.y > 0.3 && center.y <= 0.4);

  // Outer spawns map cleanly inside [-60, +60] and round-trip back to server 2D
  for (const sp of MAP_DATA.spawnPoints) {
    const p3 = toWorld3D(sp.x, sp.y);
    assert.ok(Math.abs(p3.x) < 60 && Math.abs(p3.z) < 60);
    assert.equal(groundHeightAt(p3.x, p3.z), 0);
    const back = toServer2D(p3.x, p3.z);
    assert.ok(Math.abs(back.x - sp.x) < 0.001);
    assert.ok(Math.abs(back.y - sp.y) < 0.001);
  }

  // Aim yaw maps +X (0 rad) to +PI/2 and +Z (+PI/2) to 0 rad
  assert.ok(Math.abs(aimAngleToYaw3D(0) - Math.PI / 2) < 0.001);
  assert.ok(Math.abs(aimAngleToYaw3D(Math.PI / 2)) < 0.001);
});

test('Every beginner card has a unique ID and a single correct choice. Skip repeats across zones', () => {
  const seen = new Set<string>();
  for (const card of VALIDATED_QUESTION_BANK) {
    assert.equal(card.difficulty, 'easy');
    assert.ok(card.questionText.length <= 90);
    assert.equal(card.timeLimit, 15);
    assert.equal(card.options?.length, 3);
    assert.equal(new Set(card.options).size, 3);
    assert.equal(card.options?.filter(opt => gradeQuestionAnswer(card, opt)).length, 1);
    const q = selectDuelQuestion({ category: 'security', seed: 100, excludeIds: seen });
    assert.ok(!seen.has(q.id));
    seen.add(q.id);
  }
  assert.equal(seen.size, 64);
});
