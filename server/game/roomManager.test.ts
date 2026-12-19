import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { Server, Socket } from 'socket.io';
import { RoomManager } from './roomManager';
import { SessionResults } from './sessionResults';
import { MAP_DATA } from '../../shared/mapData';
import { DUEL_DAMAGE, DUEL_RECOVERY_MS, PLAYER_MAX_SHIELD } from '../../shared/rules';
import type { ChestQuestion, ChestResult, DuelQuestion, MatchFinishedPayload, MatchPlayerResult } from '../../shared/types';

function setup(t: TestContext, count = 2) {
  const messages: { to: string; event: string; data: unknown }[] = [];
  const manager = new RoomManager({
    to: (to: string) => ({ emit: (event: string, data: unknown) => messages.push({ to, event, data }) }),
  } as unknown as Server);
  const guest = (id: string) => ({
    playerId: id, username: id, skinId: 'arctic',
    socket: { id, join() {}, leave() {}, emit() {} } as unknown as Socket,
  });
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 100000 });
  const host = guest('Luna');
  const room = manager.createRoom({ ...host, mode: 'training', botCount: count - 1 });
  const players = Array.from(room.players.values());
  for (const [i, p] of players.entries()) {
    if (i !== 0) {
      // Human input in an isolated unranked room, without touching an external database.
      p.connected = false;
      p.isBot = false;
      manager.joinRoom({ ...guest(p.id), roomCode: room.roomCode });
    }
    p.x = 800 + 50 * i;
    p.y = 800;
    p.duelReadyAt = 0;
  }
  function advance(ms = 50) { t.mock.timers.tick(ms); }
  function answer(p: typeof players[number], answer: string, id = p.duel!.id) {
    manager.handleSubmitAnswer(guest(p.id).socket, { attemptId: id, answer });
  }
  function answerChest(p: typeof players[number], answer: string, attemptId = p.chest!.id) {
    manager.handleChestAnswer(guest(p.id).socket, { attemptId, answer });
  }
  return { room, manager, players, host, messages, advance, answer, answerChest };
}

test('Only paired players receive the question. First correct answer wins exactly once', t => {
  const { room, players: [a,b,c], messages, advance, answer, host, manager } = setup(t, 3);
  advance();
  const questions = messages.filter(m => m.event === 'duel:question');
  assert.deepEqual(questions.map(m => m.to), [a.id,b.id]);
  const [first, second] = questions.map(m => m.data as DuelQuestion);
  assert.equal(first.attemptId, second.attemptId);
  assert.equal(first.questionText, second.questionText);
  assert.deepEqual(first.options, second.options);
  assert.equal(first.expiresAt, second.expiresAt);
  assert.equal('correctAnswer' in first || 'explanation' in first, false);
  assert.equal(c.duel, null);
  const duel = a.duel!;
  manager.handlePlayerInput(host.socket, { dx: 1, dy: 0, aimAngle: 1 });
  manager.handleAbilityUse(host.socket, { abilityId: 'cloudfront_dash', aimAngle: 0 });
  advance();
  assert.equal(a.x, 800);
  assert.equal(a.energy, 20);
  b.shield = 25;
  answer(a, duel.question.correctAnswer, 'wrong-id');
  assert.equal(b.hp, 100);
  answer(a, duel.question.correctAnswer);
  answer(b, duel.question.correctAnswer, duel.id);
  answer(a, duel.question.correctAnswer, duel.id);
  assert.equal(b.hp, 100 - DUEL_DAMAGE + 25);
  assert.equal(b.shield, 0);
  assert.equal(a.hp, 100);
  assert.equal(a.correctAnswers, 1);
  assert.equal(room.attemptsLog.length, 1);
  advance(1000);
  assert.equal(a.duel, null);
  assert.equal(b.duel, null);
});

test('Incorrect answers lock one player without revealing the answer. Double miss and timeouts do no damage', t => {
  const { players: [a,b], messages, answer, advance } = setup(t);
  advance();
  answer(a, 'incorrecta');
  assert.equal(messages.at(-1)?.event, 'duel:miss');
  answer(a, a.duel!.question.correctAnswer);
  assert.equal(b.hp, 100);
  answer(b, 'incorrecta');
  assert.equal(a.hp, 100);
  assert.equal(a.duel, null);
  advance(DUEL_RECOVERY_MS + 100);
  advance(26000);
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 100);
  assert.equal(a.incorrectAnswers, 2);
  advance(DUEL_RECOVERY_MS + 100);
  answer(a, 'incorrecta');
  answer(b, b.duel!.question.correctAnswer);
  assert.equal(a.hp, 65);
});

test('Cover blocks duels. A chest cannot be claimed by two players or exceed stat caps', t => {
  const { room, players: [a,b], advance, messages, answerChest, manager, host } = setup(t);
  Object.assign(a, { x: 1130, y: 1200 });
  Object.assign(b, { x: 1270, y: 1200 });
  advance();
  assert.equal(a.duel, null);
  const chest = MAP_DATA.chests.find(c => c.rare)!;
  Object.assign(a, { x: chest.x, y: chest.y, hp: 70, shield: 10, energy: 98 });
  Object.assign(b, { x: chest.x, y: chest.y, hp: 60 });
  advance();
  const attempt = a.chest!;
  const prompts = messages.filter(m => m.event === 'chest:question');
  assert.deepEqual(prompts.map(m => m.to), [a.id]);
  const prompt = prompts[0].data as ChestQuestion;
  assert.equal(prompt.rare, true);
  assert.deepEqual(prompt.reward, { hp: 30, shield: 40, energy: 2 });
  assert.ok(!('correctAnswer' in prompt) && !('explanation' in prompt));
  assert.equal(a.duel, null);
  assert.equal(b.chest, null);
  assert.equal(room.openedChests.size, 0);
  manager.handlePlayerInput(host.socket, { dx: 1, dy: 0, aimAngle: 0 });
  manager.handleAbilityUse(host.socket, { abilityId: 'shield_protection', aimAngle: 0 });
  answerChest(b, attempt.question.correctAnswer, attempt.id);
  answerChest(a, attempt.question.correctAnswer, 'stale-id');
  advance();
  assert.deepEqual([a.x, a.hp, a.shield, a.energy], [chest.x, 70, 10, 98]);
  answerChest(a, attempt.question.correctAnswer);
  answerChest(a, attempt.question.correctAnswer, attempt.id);
  assert.ok(room.openedChests.has(chest.id));
  assert.deepEqual([a.hp, a.shield, a.energy], [100, PLAYER_MAX_SHIELD, 100]);
  assert.deepEqual([b.hp, b.shield, b.energy], [60, 0, 20]);
  assert.equal(messages.filter(m => m.event === 'chest:result').length, 1);
  assert.equal(room.attemptsLog.length, 1);
});

test('Failed or expired chests stay closed and require leaving the area before retrying', t => {
  const { room, players: [a], advance, answerChest, messages } = setup(t);
  const chest = MAP_DATA.chests.find(c => !c.rare)!;
  Object.assign(a, { x: chest.x, y: chest.y, hp: 40 });
  advance();
  const first = a.chest!;
  answerChest(a, 'error');
  answerChest(a, first.question.correctAnswer, first.id);
  advance(3000);
  assert.equal(Boolean(a.chest), false);
  assert.deepEqual([a.hp, a.shield, a.energy], [40, 0, 20]);
  const returnToChest = () => {
    a.x = 400;
    a.y = 400;
    advance();
    a.x = chest.x;
    a.y = chest.y;
    advance();
    return a.chest!;
  };
  const second = returnToChest();
  assert.notEqual(second.question.id, first.question.id);
  advance(second.question.timeLimit * 1000 + 50);
  assert.equal(room.openedChests.size, 0);
  assert.equal(a.incorrectAnswers, 2);
  returnToChest();
  answerChest(a, '');
  assert.equal(room.openedChests.size, 0);
  assert.equal(a.incorrectAnswers, 2);
  const final = returnToChest();
  answerChest(a, final.question.correctAnswer);
  assert.deepEqual([a.hp, a.shield, a.energy], [65, 25, 35]);
  assert.deepEqual(messages.filter(m => m.event === 'chest:result').map(m => (m.data as ChestResult).outcome),
    ['incorrect', 'expired', 'skipped', 'opened']);
});

test('A bot must wait to answer a chest, just like a human', t => {
  const { room, players: [,bot], advance } = setup(t);
  const chest = MAP_DATA.chests[0];
  Object.assign(bot, { isBot: true, x: chest.x, y: chest.y });
  advance();
  assert.ok(bot.chest);
  assert.equal(room.openedChests.size, 0);
  advance(3800);
  assert.equal(room.attemptsLog.length, 1);
  assert.equal(room.openedChests.size, bot.correctAnswers);
});

test('Eliminations produce one survivor, correct placements and no competitive entries in practice', t => {
  const { manager, players: [a,b], answer, advance, messages } = setup(t);
  for (let i = 0; i < 3; i++) {
    advance(i ? DUEL_RECOVERY_MS + 50 : 50);
    answer(a, a.duel!.question.correctAnswer);
  }
  advance();
  const result = messages.find(m => m.event === 'match:finished')?.data as MatchFinishedPayload;
  assert.equal(result.winnerId, a.id);
  assert.equal(result.standings[0].kills, 1);
  assert.equal(result.standings[1].finalPosition, 2);
  assert.equal(b.alive, false);
  assert.equal(manager.results.leaderboard('global').length, 0);
  assert.equal(manager.results.lastPractice(a.id)?.correctAnswers, 3);
});

test('Session leaderboard respects week, topic, cumulative accuracy and training isolation', () => {
  const results = new SessionResults();
  const row: MatchPlayerResult = {
    playerId: 'a', username: 'Ada', isBot: false, skinId: 'arctic', finalPosition: 1,
    kills: 2, score: 610, correctAnswers: 3, incorrectAnswers: 1, accuracy: 75, survivalTimeSec: 31,
    categoryBreakdown: { aws_compute: { total: 2, correct: 1 }, math_logic: { total: 2, correct: 2 } },
  };
  results.record('competitive', [row], Date.now() - 8 * 86400000);
  results.record('competitive', [row]);
  results.record('training', [row, { ...row, playerId: 'bot', isBot: true }]);
  assert.equal(results.profile('a')?.totalScore, 1220);
  assert.equal(results.profile('a')?.accuracy, 75);
  assert.equal(results.leaderboard('weekly')[0].matchesPlayed, 1);
  assert.equal(results.leaderboard('global').length, 1);
  assert.equal(results.leaderboard('aws')[0].awsCorrect, 2);
  assert.equal(results.leaderboard('aws')[0].accuracy, 50);
});
