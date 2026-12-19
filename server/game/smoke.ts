// Isolated network smoke test. Never address a deployed backend or write to a real ranking.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { MAP_DATA } from '../../shared/mapData';
import { setMaxListeners } from 'node:events';
import { nextWaypoint } from './navigation';
import { VALIDATED_QUESTION_BANK, generateDeterministicMathQuestion } from '../../shared/questionBank';
import type { ActiveQuestion, ChestQuestion, ChestResult, DuelQuestion, MatchFinishedPayload, MatchTickPayload } from '../../shared/types';

const port = 32000 + Math.floor(Math.random() * 5000);
const base = 'http://127.0.0.1:' + port;
const sockets: Socket[] = [];
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  windowsHide: true,
  env: { ...process.env, NODE_ENV: 'production', PORT: String(port), AWS_REGION: '', AWS_SECRET_NAME: '',
    DATABASE_URL: '', BEDROCK_MODEL_ID: '', DOTENV_CONFIG_PATH: '.env.example' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const playFullMatch = process.argv.includes('--royale');
const timeout = AbortSignal.timeout(playFullMatch ? 240000 : 120000);
setMaxListeners(40, timeout);

function once(socket: Socket, name: string): Promise<[unknown]> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error('Timeout waiting for ' + name));
    timeout.addEventListener('abort', abort, { once: true });
    socket.once(name, payload => {
      timeout.removeEventListener('abort', abort);
      resolve([payload]);
    });
  });
}

async function guest(username: string) {
  const response = await fetch(base + '/api/auth/guest', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username }),
  });
  const { token, player } = await response.json();
  const socket = io(base, { auth: { token }, transports: ['websocket'], reconnection: false });
  sockets.push(socket);
  await once(socket, 'connect');
  return { socket, player, token };
}

function solve(q: ActiveQuestion) {
  assert(!('correctAnswer' in q));
  const record = VALIDATED_QUESTION_BANK.find(item => item.id === q.questionId) ??
    generateDeterministicMathQuestion(Number(q.questionId.split('-').at(-1)));
  assert.equal(record.questionText, q.questionText);
  return { attemptId: q.attemptId, answer: record.correctAnswer };
}

try {
  await new Promise<void>((resolve, reject) => {
    child.stdout.on('data', chunk => {
      if (chunk.toString().includes('server_listening')) resolve();
    });
    child.once('exit', () => reject(new Error('Test server failed to start')));
    timeout.addEventListener('abort', () => reject(timeout.reason));
  });
  const a = await guest('Luna');
  const b = await guest('Sol');
  const {roomCode} = await a.socket.timeout(4000).emitWithAck('room:create', { mode: 'competitive' });
  assert.equal(roomCode.length, 6);
  const join = await b.socket.timeout(4000).emitWithAck('room:join', {roomCode});
  assert.ok(join.ok);
  const ready = once(a.socket, 'room:state');
  b.socket.emit('room:ready', {ready:true});
  await ready;
  const finish = once(a.socket, 'match:finished');
  const start = await a.socket.timeout(4000).emitWithAck('room:start', {});
  assert.ok(start.ok);
  let rounds = 0;
  let looted = 0;
  let chest: typeof MAP_DATA.chests[number] | undefined;
  a.socket.on('chest:question', (q: ChestQuestion) => {
    assert.equal(q.kind, 'chest');
    a.socket.emit('chest:answer', solve(q));
  });
  a.socket.on('chest:result', (r: ChestResult) => {
    assert.equal(r.outcome, 'opened');
    assert.ok(r.reward);
    looted++;
  });
  const questions = new Set<string>();
  b.socket.on('duel:question', (q: DuelQuestion) => {
    questions.add(q.attemptId);
    b.socket.emit('duel:answer', {attemptId: q.attemptId, answer:'No sé'});
  });
  a.socket.on('duel:question', (q: DuelQuestion) => {
    rounds++;
    const response = solve(q);
    setTimeout(() => a.socket.emit('duel:answer', response), 150);
  });
  a.socket.on('match:tick', (state: MatchTickPayload) => {
    const me = state.players.find(p => p.id === a.player.id)!;
    const target = state.players.find(p => p.id === b.player.id)!;
    if (me.dueling || state.mode === 'training') return;
    if (!chest) {
      const dist = (c: typeof MAP_DATA.chests[number]) => Math.hypot(me.x - c.x, me.y - c.y);
      chest = [...MAP_DATA.chests].sort((x,y) => dist(x) - dist(y))[0];
    }
    const point = nextWaypoint(me, looted ? target : chest);
    const dx = point.x - me.x, dy = point.y - me.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    a.socket.emit('player:input', {dx:dx/len, dy:dy/len, aimAngle:Math.atan2(dy,dx)});
  });
  const [result] = await finish as [MatchFinishedPayload];
  assert.equal(result.winnerId, a.player.id);
  assert.equal(result.standings[0].kills, 1);
  assert.equal(rounds, questions.size);
  assert.ok(rounds >= 3);
  assert.ok(looted > 0);
  const board = await (await fetch(base + '/api/leaderboard')).json();
  assert.equal(board.entries.length, 2);
  assert.equal(board.entries[0].victories, 1);
  const profile = await (await fetch(base + '/api/profile/' + a.player.id)).json();
  assert.equal(profile.profile.totalScore, result.standings[0].score);
  const headers = { 'Content-Type':'application/json', Authorization:'Bearer ' + a.token };
  const scenario = await (await fetch(base + '/api/intelligence/training-scenario', {
    method: 'POST', headers, body: JSON.stringify({topic:'networking'}),
  })).json();
  assert.equal(scenario.challenge.category, 'networking');
  const report = await (await fetch(base + '/api/intelligence/report', {
    method: 'POST', headers, body: JSON.stringify(result.standings[0]),
  })).json();
  assert.equal(report.report.generatedBy, 'deterministic-fallback');
  assert.doesNotMatch(report.report.summary, /BEDROCK_MODEL_ID|AWS_REGION/);
  console.log('Competitive match OK', { rounds, looted, seconds: result.durationSec, score: result.standings[0].score });
  a.socket.emit('room:leave');
  b.socket.emit('room:leave');
  const practiceEnd = once(a.socket, 'match:finished');
  await a.socket.timeout(4000).emitWithAck('room:create', {mode:'training',botCount:1});
  const [practice] = await practiceEnd as [MatchFinishedPayload];
  assert.equal(practice.winnerId, a.player.id);
  const updated = await (await fetch(base + '/api/profile/' + a.player.id)).json();
  assert.equal(updated.profile.matchesPlayed, 1);
  assert.equal(updated.practice.finalPosition, 1);
  console.log('Training OK', { seconds: practice.durationSec, score: practice.standings[0].score });

  const guests = await Promise.all(Array.from({ length: 31 }, (_, i) => guest('Pilot' + i)));
  const [host, ...rest] = guests;
  const group = guests.slice(0, 30);
  const full = await host.socket.timeout(4000).emitWithAck('room:create', { mode: 'competitive', skinId: 'cobalt' });
  const joins = await Promise.all(rest.slice(0, 29).map(g =>
    g.socket.timeout(5000).emitWithAck('room:join', { roomCode: full.roomCode })));
  assert.equal(joins.filter(j => j.ok).length, 29);
  const denied = await guests[30].socket.timeout(4000).emitWithAck('room:join', { roomCode: full.roomCode });
  assert.equal(denied.ok, false);
  assert.match(denied.error, /30\/30/);

  await Promise.all(group.map(async g => {
    g.socket.emit('room:ready', { ready: true });
    await g.socket.timeout(5000).emitWithAck('ping:rtt');
  }));
  const snapshots = group.map(g => once(g.socket, 'match:tick'));
  const launched = await host.socket.timeout(4000).emitWithAck('room:start', {});
  assert.ok(launched.ok);
  for (const [data] of await Promise.all(snapshots)) {
    const tick = data as MatchTickPayload;
    assert.equal(tick.aliveCount, 30);
    assert.equal(new Set(tick.players.map(p => p.x + ',' + p.y)).size, 30);
    assert.equal(tick.players.find(p => p.id === host.player.id)?.skinId, 'cobalt');
  }
  const fullEnd = once(host.socket, 'match:finished');
  if (playFullMatch) {
    // Drive each guest through the same movement and answer events used by the game.
    const duels = new Set<string>();
    let opened = 0;
    for (const { socket, player } of group) {
      socket.on('match:tick', (tick: MatchTickPayload) => {
        const me = tick.players.find(p => p.id === player.id)!;
        if (!me.alive || me.dueling) return;
        const distance = (p: typeof me) => Math.hypot(p.x - me.x, p.y - me.y);
        const rival = tick.players.filter(p => p !== me && p.alive && !p.dueling)
          .sort((x, y) => distance(x) - distance(y))[0];
        const point = rival ? nextWaypoint(me, rival) : me;
        const dx = point.x - me.x, dy = point.y - me.y;
        const norm = Math.max(1, Math.hypot(dx, dy));
        socket.emit('player:input', { dx: dx / norm, dy: dy / norm, aimAngle: Math.atan2(dy, dx) });
      });
      socket.on('duel:question', (q: DuelQuestion) => {
        duels.add(q.attemptId);
        const answer = solve(q);
        setTimeout(() => socket.emit('duel:answer', answer), 100 + Math.random() * 300);
      });
      socket.on('chest:question', (q: ChestQuestion) => socket.emit('chest:answer', solve(q)));
      socket.on('chest:result', (r: ChestResult) => { if (r.reward) opened++; });
    }
    const [final] = await fullEnd as [MatchFinishedPayload];
    assert.equal(final.standings.reduce((total, p) => total + p.kills, 0), 29);
    assert.equal(final.winnerId, final.standings[0].playerId);
    console.log('30-player battle OK', { seconds: final.durationSec, duels: duels.size, opened });
  } else {
    for (const g of group.slice(1)) g.socket.emit('room:leave');
  }
  const [fullResult] = await fullEnd as [MatchFinishedPayload];
  if (!playFullMatch) assert.equal(fullResult.winnerId, host.player.id);
  assert.equal(new Set(fullResult.standings.map(p => p.finalPosition)).size, 30);
  console.log('30 online clients OK, 30 unique spawns, 31st refused, 30 final positions.');
} finally {
  sockets.forEach(s => s.disconnect());
  child.kill();
}
