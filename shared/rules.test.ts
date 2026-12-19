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

// ---- Property 1: Limpieza y validación del tema (salas-por-tema) ----
import * as topicRulesP1 from './rules';

function topicP1Prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function topicP1RandomString(rand: () => number): string {
  const pieces = [
    'a', 'B', 'z', '9', 'ñ', 'é', '😀', '-', '_', '.', ' ', '  ', '\t', '\n', '\r\n', '\u0000', '\u001f',
    '\u007f', '\u0085', '\u009f', '\u2028', '\u00a0', '<<<TEMA>>>', '<<<TEM', 'A>>>', '<<<<TEMA>>>>>>',
    'cloud', 'ciberseguridad',
  ];
  const count = Math.floor(rand() * 30);
  let s = '';
  for (let i = 0; i < count; i++) s += pieces[Math.floor(rand() * pieces.length)];
  return s;
}

test('Property 1: cleanTopic y validateTopicInput (Validates: Requirements 1.2, 1.4, 1.5, 13.3)', () => {
  const rand = topicP1Prng(20240601);
  const delimiter = topicRulesP1.TOPIC_PROMPT_DELIMITER;
  for (let i = 0; i < 300; i++) {
    const s = topicP1RandomString(rand);
    const cleaned = topicRulesP1.cleanTopic(s);

    assert.ok(!/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/.test(cleaned), `control chars in ${JSON.stringify(s)}`);
    assert.ok(!/\s{2,}/.test(cleaned), `consecutive spaces in ${JSON.stringify(s)}`);
    assert.ok(!/^\s|\s$/.test(cleaned), `edge spaces in ${JSON.stringify(s)}`);
    assert.ok(!cleaned.includes(delimiter), `delimiter in ${JSON.stringify(s)}`);
    assert.equal(topicRulesP1.cleanTopic(cleaned), cleaned, 'idempotent');

    const result = topicRulesP1.validateTopicInput(s);
    const expectedOk =
      cleaned.length === 0 ||
      (cleaned.length >= topicRulesP1.TOPIC_MIN_LENGTH && cleaned.length <= topicRulesP1.TOPIC_MAX_LENGTH);
    assert.equal(result.ok, expectedOk, `validity for ${JSON.stringify(s)}`);
    if (result.ok) assert.equal(result.topic, cleaned);
  }

  // Boundary lengths and the delimiter-reassembly case
  const plain = (n: number) => 'a'.repeat(n);
  assert.equal(topicRulesP1.validateTopicInput(plain(2)).ok, false);
  assert.equal(topicRulesP1.validateTopicInput(plain(3)).ok, true);
  assert.equal(topicRulesP1.validateTopicInput(plain(40)).ok, true);
  assert.equal(topicRulesP1.validateTopicInput(plain(41)).ok, false);
  assert.equal(topicRulesP1.validateTopicInput('   \n\t ').ok, true);
  assert.ok(!topicRulesP1.cleanTopic('<<<TE<<<TEMA>>>MA>>>').includes(delimiter));
});

// ---- Property 3: Deduplicación (salas-por-tema) ----
import * as topicRulesP3 from './rules';

function topicP3Prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x85ebca6b);
    t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
}

test('Property 3: dedupeTopicQuestions (Validates: Requirements 5.7)', () => {
  const rand = topicP3Prng(777001);
  const bases = ['¿Qué es la nube?', 'Qué es la nube', 'QUÉ ES LA NUBE!!', 'que es la nube', '¿Qué es S3?', 'Cuánto cuesta?', 'Cuanto   cuesta', 'Ñandú', 'nandu', '   ', '?!'];
  for (let i = 0; i < 300; i++) {
    const n = Math.floor(rand() * 25);
    const list = Array.from({ length: n }, (_, idx) => ({
      questionText: bases[Math.floor(rand() * bases.length)] + (rand() < 0.3 ? ` ${Math.floor(rand() * 4)}` : ''),
      idx,
    }));
    const out = topicRulesP3.dedupeTopicQuestions(list);

    const keys = out.map(q => topicRulesP3.normalizeQuestionKey(q.questionText));
    assert.equal(new Set(keys).size, keys.length, 'no duplicate keys');

    // First occurrence of each key kept, in original order
    const expected: typeof list = [];
    const seen = new Set<string>();
    for (const q of list) {
      const k = topicRulesP3.normalizeQuestionKey(q.questionText);
      if (!seen.has(k)) {
        seen.add(k);
        expected.push(q);
      }
    }
    assert.deepEqual(out, expected);

    assert.deepEqual(topicRulesP3.dedupeTopicQuestions(out), out, 'idempotent');
  }
});

// --- Property 5: Umbral de preguntas válidas (task 1.8) ---
import {
  decideTopicOutcome as decideTopicOutcomeP5,
  TOPIC_MIN_VALID_QUESTIONS as TOPIC_MIN_VALID_QUESTIONS_P5,
} from './rules';

function createPrngP5(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Feature: salas-por-tema, Property 5: Umbral de preguntas válidas
// **Validates: Requirements 6.1**
test('Property 5: decideTopicOutcome is ready if and only if validCount >= 8', () => {
  assert.equal(TOPIC_MIN_VALID_QUESTIONS_P5, 8);
  const rand = createPrngP5(0x5eed0005);
  for (let i = 0; i < 200; i += 1) {
    const n = Math.floor(rand() * 41); // 0..40
    assert.equal(decideTopicOutcomeP5(n), n >= 8 ? 'ready' : 'bank', `n=${n}`);
  }
  // Boundary examples
  assert.equal(decideTopicOutcomeP5(0), 'bank');
  assert.equal(decideTopicOutcomeP5(7), 'bank');
  assert.equal(decideTopicOutcomeP5(8), 'ready');
  assert.equal(decideTopicOutcomeP5(24), 'ready');
});

// ---- Property 2: Aceptación de preguntas por formato (salas-por-tema) ----
import * as topicRulesP2 from './rules';

function topicP2Prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x85ebca6b);
    t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
}

function topicP2Text(rand: () => number, len: number): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzáéíóúñ0123456789';
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(rand() * alphabet.length)];
  return s;
}

function topicP2Candidate(rand: () => number): { candidate: unknown; expected: boolean } {
  const pick = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const textLen = rand() < 0.5 ? pick(1, 90) : pick(85, 100);
  const questionText = topicP2Text(rand, textLen);
  const optionCount = rand() < 0.6 ? 3 : pick(0, 5);
  const options: string[] = [];
  for (let i = 0; i < optionCount; i++) {
    const r = rand();
    if (r < 0.1) options.push('');
    else if (r < 0.2 && i > 0) options.push(options[Math.floor(rand() * i)]);
    else options.push(topicP2Text(rand, rand() < 0.7 ? pick(1, 40) : pick(38, 46)));
  }
  let correctAnswer: string;
  const c = rand();
  if (c < 0.7 && options.length > 0) correctAnswer = options[Math.floor(rand() * options.length)];
  else if (c < 0.85) correctAnswer = topicP2Text(rand, 12) + '#absent';
  else correctAnswer = '';
  const explanation = rand() < 0.85 ? topicP2Text(rand, pick(1, 80)) : '';

  const nonEmptyOptions = options.every(o => o.length > 0 && o.length <= 40);
  const expected =
    questionText.length <= 90 &&
    options.length === 3 &&
    new Set(options).size === 3 &&
    nonEmptyOptions &&
    options.filter(o => o === correctAnswer).length === 1 &&
    explanation.length > 0;
  return { candidate: { questionText, options, correctAnswer, explanation }, expected };
}

test('Property 2: isValidTopicQuestion acepta por formato (Validates: Requirements 5.6)', () => {
  const rand = topicP2Prng(5060606);
  let accepted = 0;
  let rejected = 0;
  for (let i = 0; i < 500; i++) {
    const { candidate, expected } = topicP2Candidate(rand);
    assert.equal(
      topicRulesP2.isValidTopicQuestion(candidate),
      expected,
      `candidate ${JSON.stringify(candidate)}`
    );
    if (expected) accepted++;
    else rejected++;
  }
  assert.ok(accepted > 0 && rejected > 0, 'generator must exercise both outcomes');

  // Non-object inputs are never accepted
  for (const bad of [null, undefined, 'x', 42, []]) {
    assert.equal(topicRulesP2.isValidTopicQuestion(bad), false);
  }
});


// ---- Property 4 (salas-por-tema): construcción de las preguntas del tema ----
import { buildTopicQuestion as p4BuildTopicQuestion } from './rules';
import { VALIDATED_QUESTION_BANK as P4_BANK } from './questionBank';

function p4CreateRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Property 4: construcción de las preguntas del tema (ids únicos fuera del banco, opciones permutadas, correctAnswer válida)', () => {
  // **Validates: Requirements 5.9, 5.10**
  const rng = p4CreateRng(0x5a4e1234);
  const int = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const bankIds = new Set<string>(P4_BANK.map(q => q.id));
  const p4Shuffle = <T,>(items: T[]): T[] => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const word = () => {
    const len = int(1, 12);
    let s = '';
    for (let i = 0; i < len; i++) s += String.fromCharCode(97 + int(0, 25));
    return s;
  };

  for (let iter = 0; iter < 150; iter++) {
    const count = int(1, 24);
    const roomCode = word().toUpperCase() + int(0, 9999);
    const topicName = word();
    const built = [];
    for (let i = 0; i < count; i++) {
      const options = [`a${word()}`, `b${word()}`, `c${word()}`];
      const raw = {
        questionText: `${word()}?`,
        options,
        correctAnswer: options[int(0, 2)],
        explanation: word(),
      };
      const q = p4BuildTopicQuestion(raw, topicName, roomCode, i, p4Shuffle);
      built.push(q);
      const qOptions = q.options ?? [];
      assert.deepEqual(qOptions.slice().sort(), raw.options.slice().sort());
      assert.equal(qOptions.length, raw.options.length);
      assert.equal(qOptions.filter(o => o === q.correctAnswer).length, 1);
      assert.equal(q.correctAnswer, raw.correctAnswer);
      assert.equal(bankIds.has(q.id), false);
    }
    assert.equal(new Set(built.map(q => q.id)).size, built.length);
  }
});

// ---- Property 6: Selección de preguntas del tema (salas-por-tema) ----
import * as topicRulesP6 from './rules';
import type { QuestionRecord as TopicP6QuestionRecord } from './types';

function topicP6Prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x7f4a7c15) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d);
    t = Math.imul(t ^ (t >>> 12), 0x297a2d39);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

function topicP6Question(id: string): TopicP6QuestionRecord {
  return {
    id,
    category: 'math_logic',
    subcategory: 'tema',
    difficulty: 'easy',
    questionType: 'multiple_choice',
    questionText: `Pregunta ${id}`,
    options: ['A', 'B', 'C'],
    correctAnswer: 'A',
    explanation: 'Explicación',
    sourceUrl: '',
    timeLimit: 15,
    energyReward: 10,
    validated: true,
    active: true,
    topicName: 'Tema',
    generatedBy: 'amazon-bedrock',
  };
}

test('Property 6: pickTopicQuestion (Validates: Requirements 7.1, 7.2, 7.3)', () => {
  const rand = topicP6Prng(60606);
  for (let i = 0; i < 200; i++) {
    const size = Math.floor(rand() * 25);
    const pool = Array.from({ length: size }, (_, k) => topicP6Question(`tema-P6${i}-${k}`));
    const poolIds = new Set(pool.map(q => q.id));

    // Random seen set, including ids foreign to the pool
    const seen = new Set<string>();
    for (const q of pool) if (rand() < 0.4) seen.add(q.id);
    if (rand() < 0.5) seen.add('foreign-id');
    const unseen = pool.filter(q => !seen.has(q.id));

    const pick = topicRulesP6.pickTopicQuestion(pool, seen, Math.floor(rand() * 2 ** 31));
    if (unseen.length > 0) {
      assert.ok(pick, 'returns a question while unseen ones exist');
      assert.ok(poolIds.has(pick.id), 'pick belongs to the pool');
      assert.ok(!seen.has(pick.id), 'pick is not in the seen set');
    } else {
      assert.equal(pick, null, 'returns null when none remain');
    }

    // Repeated draws never repeat and exhaust after exactly the unseen count
    const drawn = new Set(seen);
    let draws = 0;
    for (;;) {
      const q = topicRulesP6.pickTopicQuestion(pool, drawn, Math.floor(rand() * 2 ** 31));
      if (q === null) break;
      assert.ok(!drawn.has(q.id), 'no repeats');
      assert.ok(poolIds.has(q.id));
      drawn.add(q.id);
      draws++;
      assert.ok(draws <= size, 'bounded');
    }
    assert.equal(draws, unseen.length);
  }
});

// ---- Property 8: Etiquetado de la carga de pregunta (toClientQuestion) ----
import type { QuestionRecord as P8QuestionRecord } from './types';

function p8Prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Property 8: toClientQuestion nunca filtra la respuesta y etiqueta solo las preguntas del tema', () => {
  // **Validates: Requirements 8.1, 8.3, 9.1**
  const rand = p8Prng(0x8a11ce);
  const pickInt = (n: number) => Math.floor(rand() * n);
  const words = ['nube', 'redes', 'cifrado', 'ñandú', 'x', 'Ciberseguridad 101', 'álgebra'];

  for (let i = 0; i < 200; i++) {
    const base = VALIDATED_QUESTION_BANK[pickInt(VALIDATED_QUESTION_BANK.length)] as P8QuestionRecord;
    const isTopic = rand() < 0.5;
    const topicName = words[pickInt(words.length)];
    const question: P8QuestionRecord = isTopic
      ? { ...base, id: `tema-ABCD-${i}`, topicName, generatedBy: 'amazon-bedrock' }
      : { ...base };
    const payload = toClientQuestion({ question, attemptId: `a-${i}`, now: pickInt(1_000_000) }) as unknown as Record<string, unknown>;

    assert.equal('correctAnswer' in payload, false);
    assert.equal('explanation' in payload, false);
    if (isTopic) {
      assert.equal(payload.topicName, topicName);
      assert.equal(payload.createdWithBedrock, true);
    } else {
      assert.equal('topicName' in payload, false);
      assert.equal('createdWithBedrock' in payload, false);
    }
  }
});
