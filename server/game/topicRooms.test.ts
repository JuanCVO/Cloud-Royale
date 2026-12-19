import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Server, Socket } from 'socket.io';
import { RoomManager } from './roomManager';
import { SpendLimiter } from './spendLimiter';
import type { GenerationResult, TopicQuestionGenerator } from '../aws/topicQuestionGenerator';
import { TOPIC_GENERATION_TIMEOUT_MS, TOPIC_QUESTIONS_REQUESTED } from '../../shared/rules';
import type { QuestionRecord, RoomStatePayload } from '../../shared/types';

const TOPIC = 'ciberseguridad';

interface Message { to: string; event: string; data: unknown }

function makeQuestions(n: number, tag = 'Q'): QuestionRecord[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `tema-TEST-${tag}${i}`,
    category: 'math_logic' as const,
    subcategory: 'tema',
    difficulty: 'easy' as const,
    questionType: 'multiple_choice' as const,
    questionText: `${tag}-TEXTO-${i}`,
    options: [`${tag}-OPCION-A-${i}`, `${tag}-OPCION-B-${i}`, `${tag}-OPCION-C-${i}`],
    correctAnswer: `${tag}-OPCION-A-${i}`,
    explanation: `${tag}-EXPLICACION-${i}`,
    sourceUrl: '',
    timeLimit: 15,
    energyReward: 10,
    validated: true,
    active: true,
    topicName: TOPIC,
    generatedBy: 'amazon-bedrock' as const,
  }));
}

const okResult = (questions: QuestionRecord[], discarded = 0): GenerationResult =>
  ({ status: 'ok', questions, discarded, calledBedrock: true });

/** Fake generator whose result is released manually, so tests control when generation ends. */
function fakeGenerator() {
  const calls: Array<{ topic: string; roomCode: string; count: number; signal: AbortSignal }> = [];
  const resolvers: Array<(r: GenerationResult) => void> = [];
  const rejecters: Array<(e: unknown) => void> = [];
  const generator: TopicQuestionGenerator = (req) => {
    calls.push(req);
    return new Promise<GenerationResult>((resolve, reject) => {
      resolvers.push(resolve);
      rejecters.push(reject);
    });
  };
  return {
    generator,
    calls,
    resolve: (r: GenerationResult, i = calls.length - 1) => resolvers[i](r),
    reject: (e: unknown, i = calls.length - 1) => rejecters[i](e),
  };
}

async function flush() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

function setup(t: TestContext, opts: { spendLimiter?: SpendLimiter; failMetrics?: boolean } = {}) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 100000 });
  const messages: Message[] = [];
  const metrics: Array<{ name: string; value: number }> = [];
  const fake = fakeGenerator();
  const manager = new RoomManager(
    { to: (to: string) => ({ emit: (event: string, data: unknown) => messages.push({ to, event, data }) }) } as unknown as Server,
    {
      questionGenerator: fake.generator,
      spendLimiter: opts.spendLimiter,
      publishMetric: (async (name: string, value: number) => {
        metrics.push({ name, value });
        if (opts.failMetrics) throw new Error('cloudwatch down');
      }) as never,
    }
  );
  const guest = (id: string) => ({
    playerId: id, username: id, skinId: 'arctic',
    socket: { id, join() {}, leave() {}, emit() {} } as unknown as Socket,
  });
  const roomStates = () => messages.filter(m => m.event === 'room:state').map(m => m.data as RoomStatePayload);
  const lastState = () => roomStates().at(-1)!;
  const advance = (ms: number) => t.mock.timers.tick(ms);
  const create = (host = guest('Luna'), topic = TOPIC) => {
    const room = manager.createRoom({ ...host, mode: 'competitive', topic });
    return { room, host };
  };
  return { manager, messages, metrics, fake, guest, roomStates, lastState, advance, create };
}

test('The room opens in preparing before any generation call, hiding the topic name', t => {
  const { fake, create, lastState, manager } = setup(t);
  const { room } = create();
  assert.equal(fake.calls.length, 0);
  assert.equal(room.topic?.status, 'preparing');
  assert.deepEqual(lastState().topic, { status: 'preparing', name: null, questionCount: null, notice: null });
  manager.startTopicGeneration(room);
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0].topic, TOPIC);
  assert.equal(fake.calls[0].count, TOPIC_QUESTIONS_REQUESTED);
});

test('A second player can join with the code while the room is preparing', t => {
  const { fake, create, guest, manager, lastState } = setup(t);
  const { room } = create();
  manager.startTopicGeneration(room);
  const res = manager.joinRoom({ ...guest('Nova'), roomCode: room.roomCode });
  assert.equal(res.ok, true);
  assert.equal(room.players.size, 2);
  assert.equal(lastState().topic?.status, 'preparing');
  assert.equal(fake.calls.length, 1);
});

test('With 8 or more valid questions the room becomes ready with the count and the name', async t => {
  const { fake, create, lastState, manager, metrics } = setup(t);
  const { room } = create();
  manager.startTopicGeneration(room);
  fake.resolve(okResult(makeQuestions(12), 3));
  await flush();
  assert.deepEqual(lastState().topic, { status: 'ready', name: TOPIC, questionCount: 12, notice: null });
  assert.ok(metrics.some(m => m.name === 'TopicRoomsGenerated' && m.value === 1));
  assert.ok(metrics.some(m => m.name === 'TopicGenerationMs'));
  assert.ok(metrics.some(m => m.name === 'TopicQuestionsDiscarded' && m.value === 3));
});

test('Starting is blocked while preparing and allowed once ready', async t => {
  const { fake, create, guest, manager } = setup(t);
  const { room, host } = create();
  manager.startTopicGeneration(room);
  const other = guest('Nova');
  manager.joinRoom({ ...other, roomCode: room.roomCode });
  manager.setReady(other.socket, true);
  const blocked = manager.requestStartMatch(host.socket);
  assert.equal(blocked.ok, false);
  assert.match(blocked.error ?? '', /preparando las preguntas/);
  assert.equal(room.status, 'waiting');
  fake.resolve(okResult(makeQuestions(10)));
  await flush();
  assert.equal(manager.requestStartMatch(host.socket).ok, true);
  assert.equal(room.status, 'countdown');
});

test('A generation that does not finish in 20 s aborts and falls back to the bank; late results are dropped', async t => {
  const { fake, create, advance, lastState, manager, messages } = setup(t);
  const { room } = create();
  manager.startTopicGeneration(room);
  advance(TOPIC_GENERATION_TIMEOUT_MS - 1);
  assert.equal(room.topic?.status, 'preparing');
  assert.equal(fake.calls[0].signal.aborted, false);
  advance(1);
  assert.equal(room.topic?.status, 'bank');
  assert.equal(fake.calls[0].signal.aborted, true);
  assert.match(lastState().topic?.notice ?? '', /banco del juego/);
  const emitted = messages.length;
  fake.resolve(okResult(makeQuestions(12)));
  await flush();
  assert.equal(room.topic?.status, 'bank');
  assert.equal(room.topic?.questions.length, 0);
  assert.equal(messages.length, emitted);
});

test('Closing the room mid-generation aborts the call and discards the result without emitting', async t => {
  const { fake, create, manager, messages, metrics } = setup(t);
  const { room, host } = create();
  manager.startTopicGeneration(room);
  manager.leaveCurrentRoom(host.socket);
  assert.equal(fake.calls[0].signal.aborted, true);
  const emitted = messages.length;
  fake.resolve(okResult(makeQuestions(12)));
  await flush();
  assert.equal(messages.length, emitted);
  assert.equal(metrics.length, 0);
  assert.equal(room.topic?.status, 'preparing');
});

test('Fewer than 8 valid questions falls back to the bank with a notice', async t => {
  const { fake, create, lastState, manager } = setup(t);
  const { room } = create();
  manager.startTopicGeneration(room);
  fake.resolve(okResult(makeQuestions(7), 17));
  await flush();
  assert.equal(lastState().topic?.status, 'bank');
  assert.match(lastState().topic?.notice ?? '', /suficientes preguntas/);
  assert.equal(room.topic?.questions.length, 0);
});

test('A Bedrock error or a thrown generator falls back to the bank', async t => {
  const { fake, create, lastState, manager } = setup(t);
  const a = create();
  manager.startTopicGeneration(a.room);
  fake.resolve({ status: 'unavailable', reason: 'error', calledBedrock: true });
  await flush();
  assert.equal(lastState().topic?.status, 'bank');
  assert.match(lastState().topic?.notice ?? '', /a tiempo/);

  const b = create({ ...a.host, playerId: 'Otro', username: 'Otro', socket: { id: 'otro', join() {}, leave() {}, emit() {} } as unknown as Socket });
  manager.startTopicGeneration(b.room);
  fake.reject(new Error('boom'));
  await flush();
  assert.equal(b.room.topic?.status, 'bank');
});

test('A rejected topic falls back to the bank and its name never appears in room:state', async t => {
  const { fake, create, roomStates, manager } = setup(t);
  const { room } = create(undefined, 'TEMA-OFENSIVO-XYZ');
  manager.startTopicGeneration(room);
  fake.resolve({ status: 'rejected', calledBedrock: true });
  await flush();
  const last = roomStates().at(-1)!;
  assert.equal(last.topic?.status, 'bank');
  assert.equal(last.topic?.name, null);
  assert.match(last.topic?.notice ?? '', /no est. disponible/);
  assert.ok(!JSON.stringify(roomStates()).includes('TEMA-OFENSIVO-XYZ'));
});

test('Per-player spend limit sends the fourth room in 10 minutes to the bank without calling Bedrock', t => {
  const { fake, create, guest, manager, advance } = setup(t);
  const host = guest('Luna');
  const rooms = [1, 2, 3, 4].map(() => create(host).room);
  for (const room of rooms) manager.startTopicGeneration(room);
  assert.equal(fake.calls.length, 3);
  assert.equal(rooms[3].topic?.status, 'bank');
  assert.match(rooms[3].topic?.notice ?? '', /varias salas/);
  advance(10 * 60 * 1000 + 1);
  const again = create(host).room;
  manager.startTopicGeneration(again);
  assert.equal(fake.calls.length, 4);
});

test('Global spend limit sends the room to the bank without calling Bedrock', t => {
  const limiter = new SpendLimiter({ global: 2 });
  const { fake, create, guest, manager } = setup(t, { spendLimiter: limiter });
  const rooms = ['A', 'B', 'C'].map(id => create(guest(id)).room);
  for (const room of rooms) manager.startTopicGeneration(room);
  assert.equal(fake.calls.length, 2);
  assert.equal(rooms[2].topic?.status, 'bank');
  assert.match(rooms[2].topic?.notice ?? '', /muchas salas/);
});

test('A failing metric publisher does not stop the room from settling', async t => {
  const { fake, create, manager, metrics } = setup(t, { failMetrics: true });
  const { room } = create();
  manager.startTopicGeneration(room);
  fake.resolve(okResult(makeQuestions(10)));
  await flush();
  assert.equal(room.topic?.status, 'ready');
  assert.ok(metrics.length > 0);
});

test('Bank fallbacks do not count as generated rooms', async t => {
  const { fake, create, manager, metrics } = setup(t);
  const { room } = create();
  manager.startTopicGeneration(room);
  fake.resolve(okResult(makeQuestions(3)));
  await flush();
  assert.ok(!metrics.some(m => m.name === 'TopicRoomsGenerated'));
  assert.ok(metrics.some(m => m.name === 'TopicGenerationMs'));
});

test('No generation calls happen during the match and duels use the topic questions', async t => {
  const { fake, create, guest, manager, advance, messages } = setup(t);
  const { room, host } = create();
  manager.startTopicGeneration(room);
  const other = guest('Nova');
  manager.joinRoom({ ...other, roomCode: room.roomCode });
  manager.setReady(other.socket, true);
  fake.resolve(okResult(makeQuestions(10)));
  await flush();
  assert.equal(manager.requestStartMatch(host.socket).ok, true);
  advance(3000);
  assert.equal(room.status, 'playing');
  [...room.players.values()].forEach((p, i) => {
    p.x = 800 + 50 * i;
    p.y = 800;
    p.duelReadyAt = 0;
  });
  advance(50);
  advance(1000);
  const questions = messages.filter(m => m.event === 'duel:question');
  assert.ok(questions.length > 0);
  for (const q of questions) {
    const data = q.data as { questionId: string; topicName?: string };
    assert.match(data.questionId, /^tema-/);
    assert.equal(data.topicName, TOPIC);
  }
  assert.equal(fake.calls.length, 1);
});

// Property 9 ----------------------------------------------------------------

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Feature: salas-por-tema, Property 9: Estado de sala sin contenido de preguntas
 * **Validates: Requirements 3.6, 9.3**
 */
test('Property 9: room:state never contains question text, options, answers or explanations', async t => {
  const rand = mulberry32(20240509);
  for (let iter = 0; iter < 100; iter++) {
    const { fake, create, guest, manager, roomStates } = setup(t);
    const tag = `P${iter}X`;
    const { room } = create(undefined, `tema ${iter}`);
    manager.startTopicGeneration(room);
    manager.joinRoom({ ...guest('Nova'), roomCode: room.roomCode });
    const outcome = rand();
    const count = Math.floor(rand() * 25);
    const pool = makeQuestions(count, tag);
    if (outcome < 0.7) fake.resolve(okResult(pool, Math.floor(rand() * 5)));
    else if (outcome < 0.8) fake.resolve({ status: 'rejected', calledBedrock: true });
    else if (outcome < 0.9) fake.resolve({ status: 'unavailable', reason: 'error', calledBedrock: true });
    else fake.reject(new Error('boom'));
    await flush();
    manager.setReady({ id: 'Nova' } as unknown as Socket, true);
    const emitted = JSON.stringify(roomStates());
    assert.ok(roomStates().length >= 2);
    for (const q of pool) {
      assert.ok(!emitted.includes(q.questionText), 'question text leaked');
      for (const o of q.options ?? []) assert.ok(!emitted.includes(o), 'option leaked');
      assert.ok(!emitted.includes(q.correctAnswer), 'answer leaked');
      assert.ok(!emitted.includes(q.explanation), 'explanation leaked');
    }
    assert.ok(!emitted.includes('correctAnswer') && !emitted.includes('explanation'));
    t.mock.timers.reset();
  }
});

// Match tests (task 5.8) ------------------------------------------------------

import { DUEL_RECOVERY_MS } from '../../shared/rules';
import { MAP_DATA } from '../../shared/mapData';
import type { MatchFinishedPayload } from '../../shared/types';

type Harness = ReturnType<typeof setup>;

/** Two humans in a competitive room; ready topic room when `pool` is given, otherwise a plain room. */
async function startMatch(t: TestContext, pool?: QuestionRecord[]) {
  const h = setup(t);
  const { room, host } = h.create(undefined, pool ? TOPIC : '');
  if (pool) h.manager.startTopicGeneration(room);
  const other = h.guest('Nova');
  h.manager.joinRoom({ ...other, roomCode: room.roomCode });
  h.manager.setReady(other.socket, true);
  if (pool) {
    h.fake.resolve(okResult(pool));
    await flush();
  }
  assert.equal(h.manager.requestStartMatch(host.socket).ok, true);
  h.advance(3000);
  assert.equal(room.status, 'playing');
  const [a, b] = [...room.players.values()];
  const place = () => {
    a.x = 800; a.y = 800; b.x = 850; b.y = 800;
    a.duelReadyAt = 0; b.duelReadyAt = 0;
  };
  place();
  return { ...h, room, host, other, a, b, place };
}

type Started = Awaited<ReturnType<typeof startMatch>>;

function answerAs(s: Started, who: 'a' | 'b', answer?: string) {
  const p = s[who];
  const sock = who === 'a' ? s.host.socket : s.other.socket;
  s.manager.handleSubmitAnswer(sock, { attemptId: p.duel!.id, answer: answer ?? p.duel!.question.correctAnswer });
}

/** Host wins three duels in a row, which ends the match. */
async function hostWinsMatch(s: Started) {
  for (let i = 0; i < 3; i++) {
    s.advance(i ? DUEL_RECOVERY_MS + 50 : 50);
    answerAs(s, 'a');
  }
  s.advance(50);
  await flush();
}

function captureLogs(t: TestContext) {
  const lines: string[] = [];
  const grab = (...args: unknown[]) => { lines.push(args.map(String).join(' ')); };
  t.mock.method(console, 'log', grab);
  t.mock.method(console, 'warn', grab);
  t.mock.method(console, 'error', grab);
  t.mock.method(console, 'info', grab);
  return lines;
}

test('After the topic questions run out, duels continue with the game bank without repeating', async t => {
  const s = await startMatch(t, makeQuestions(8));
  const ids: string[] = [];
  for (let i = 0; i < 9; i++) {
    s.advance(i ? DUEL_RECOVERY_MS + 50 : 50);
    assert.ok(s.a.duel && s.b.duel, `duel ${i} should start`);
    ids.push(s.a.duel!.question.id);
    // Both answer wrong: a draw that deals no damage, so the match keeps going.
    answerAs(s, 'a', 'respuesta-incorrecta');
    answerAs(s, 'b', 'respuesta-incorrecta');
    s.place();
  }
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.slice(0, 8).every(id => id.startsWith('tema-')), 'first 8 come from the topic');
  assert.ok(!ids[8].startsWith('tema-'), 'the 9th comes from the bank');
  assert.equal(s.room.topic?.status, 'ready');
  assert.equal(s.fake.calls.length, 1);
});

test('A topic room is kept out of results and Neon and announces countsForRanking false', async t => {
  const s = await startMatch(t, makeQuestions(10));
  await hostWinsMatch(s);
  const finished = s.messages.find(m => m.event === 'match:finished')?.data as MatchFinishedPayload;
  assert.ok(finished, 'match finished');
  assert.equal(finished.countsForRanking, false);
  assert.equal(finished.persistedToNeon, false);
  assert.equal(s.room.matchPersisted, false);
  assert.equal(s.manager.results.leaderboard('global').length, 0);
  assert.equal(s.manager.results.profile('Luna'), null);
});

test('A topic room that fell back to the bank is also excluded from ranking', async t => {
  const h = setup(t);
  const { room, host } = h.create();
  h.manager.startTopicGeneration(room);
  const other = h.guest('Nova');
  h.manager.joinRoom({ ...other, roomCode: room.roomCode });
  h.manager.setReady(other.socket, true);
  h.fake.resolve({ status: 'unavailable', reason: 'error', calledBedrock: true });
  await flush();
  assert.equal(room.topic?.status, 'bank');
  h.manager.requestStartMatch(host.socket);
  h.advance(3000);
  const [a, b] = [...room.players.values()];
  for (let i = 0; i < 3; i++) {
    a.x = 800; a.y = 800; b.x = 850; b.y = 800;
    if (!i) { a.duelReadyAt = 0; b.duelReadyAt = 0; }
    h.advance(i ? DUEL_RECOVERY_MS + 50 : 50);
    h.manager.handleSubmitAnswer(host.socket, { attemptId: a.duel!.id, answer: a.duel!.question.correctAnswer });
  }
  h.advance(50);
  await flush();
  const finished = h.messages.find(m => m.event === 'match:finished')?.data as MatchFinishedPayload;
  assert.ok(finished);
  assert.equal(finished.countsForRanking, false);
  assert.equal(room.matchPersisted, false);
  assert.equal(h.manager.results.leaderboard('global').length, 0);
});

test('A competitive room without topic is still recorded and persisted', async t => {
  const s = await startMatch(t);
  assert.equal(s.room.topic, undefined);
  await hostWinsMatch(s);
  const finished = s.messages.find(m => m.event === 'match:finished')?.data as MatchFinishedPayload;
  assert.ok(finished);
  assert.equal(finished.countsForRanking, undefined);
  assert.equal(finished.persistedToNeon, false); // no DATABASE_URL in tests
  assert.equal(s.room.matchPersisted, true, 'persistence was attempted');
  assert.ok(s.manager.results.leaderboard('global').length > 0);
});

test('quick_play and the room list never offer topic rooms, in any topic state', async t => {
  const h = setup(t);
  const preparing = h.create(h.guest('A')).room;
  h.manager.startTopicGeneration(preparing);
  const ready = h.create(h.guest('B')).room;
  h.manager.startTopicGeneration(ready);
  h.fake.resolve(okResult(makeQuestions(10)));
  await flush();
  const bank = h.create(h.guest('C')).room;
  h.manager.startTopicGeneration(bank);
  h.fake.resolve({ status: 'rejected', calledBedrock: true });
  await flush();
  assert.deepEqual([preparing.topic?.status, ready.topic?.status, bank.topic?.status], ['preparing', 'ready', 'bank']);
  assert.deepEqual(h.manager.listJoinableRooms(), []);

  const plain = h.manager.createRoom({ ...h.guest('D'), mode: 'competitive' });
  assert.deepEqual(h.manager.listJoinableRooms().map(r => r.roomCode), [plain.roomCode]);

  const quick = h.manager.quickJoinOrCreate(h.guest('E'));
  assert.equal(quick.roomCode, plain.roomCode);
  const quick2 = h.manager.quickJoinOrCreate(h.guest('F'));
  assert.ok(![preparing, ready, bank].some(r => r.roomCode === quick2.roomCode));
  for (const r of [preparing, ready, bank]) assert.equal(r.players.size, 1);

  // A topic room is still reachable with its code.
  assert.equal(h.manager.joinRoom({ ...h.guest('G'), roomCode: ready.roomCode }).ok, true);
});

test('quick_play creates a fresh room when the only open room has a topic', t => {
  const h = setup(t);
  const topicRoom = h.create().room;
  const quick = h.manager.quickJoinOrCreate(h.guest('Nova'));
  assert.notEqual(quick.roomCode, topicRoom.roomCode);
  assert.equal(quick.topic, undefined);
  assert.equal(topicRoom.players.size, 1);
});

test('correctAnswer and explanation appear only in chest:result and duel:result', async t => {
  const s = await startMatch(t, makeQuestions(10));

  // Chest attempt: place the host on a chest while hurt so the reward is not empty.
  const chest = MAP_DATA.chests[0];
  s.a.hp = 50; s.a.shield = 0; s.a.energy = 0;
  s.a.x = chest.x; s.a.y = chest.y;
  s.b.x = chest.x + 900; s.b.y = chest.y;
  s.advance(50);
  assert.ok(s.a.chest, 'chest question opened');
  s.manager.handleChestAnswer(s.host.socket, { attemptId: s.a.chest!.id, answer: 'incorrecta' });

  // Duel attempt.
  s.place();
  s.a.duelReadyAt = 0; s.b.duelReadyAt = 0;
  s.advance(DUEL_RECOVERY_MS + 50);
  assert.ok(s.a.duel, 'duel started');
  answerAs(s, 'a');
  s.advance(50);

  const pending = s.messages.filter(m => m.event === 'chest:question' || m.event === 'duel:question');
  assert.ok(pending.some(m => m.event === 'chest:question'));
  assert.ok(pending.some(m => m.event === 'duel:question'));
  for (const m of s.messages.filter(x => x.event !== 'chest:result' && x.event !== 'duel:result')) {
    const json = JSON.stringify(m.data) ?? '';
    assert.ok(!json.includes('"correctAnswer":'), `${m.event} leaks correctAnswer`);
    assert.ok(!json.includes('"explanation":'), `${m.event} leaks explanation`);
    assert.ok(!json.includes('EXPLICACION'), `${m.event} leaks explanation text`);
  }
  const chestResult = s.messages.find(m => m.event === 'chest:result')?.data as { correctAnswer: string; explanation: string };
  const duelResult = s.messages.find(m => m.event === 'duel:result')?.data as { correctAnswer: string; explanation: string };
  for (const r of [chestResult, duelResult]) {
    assert.ok(r, 'result emitted');
    assert.match(r.correctAnswer, /OPCION-A-/);
    assert.match(r.explanation, /EXPLICACION-/);
  }
});

test('Server logs never contain answers or question text', async t => {
  const logs = captureLogs(t);
  const s = await startMatch(t, makeQuestions(10, 'LOGQ'));
  await hostWinsMatch(s);
  s.manager.leaveCurrentRoom(s.host.socket);
  assert.ok(logs.length > 0, 'logs were captured');
  const joined = logs.join('\n');
  assert.ok(logs.some(l => l.includes('topic_generation_settled')));
  for (const secret of ['LOGQ-TEXTO', 'LOGQ-OPCION', 'LOGQ-EXPLICACION', '"correctAnswer"', '"questionText"']) {
    assert.ok(!joined.includes(secret), `logs leak ${secret}`);
  }
});

