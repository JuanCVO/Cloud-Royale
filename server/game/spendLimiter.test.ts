import assert from 'node:assert/strict';
import test from 'node:test';
import { SpendLimiter, type SpendDecision } from './spendLimiter';

const MIN = 60_000;
const PLAYER_WINDOW = 10 * MIN;
const GLOBAL_WINDOW = 60 * MIN;

/** mulberry32 seeded PRNG */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reference model: list of accepted (player, time); counts those inside each window. */
class ReferenceModel {
  private accepted: Array<{ player: string; t: number }> = [];

  decide(player: string, t: number): SpendDecision {
    const playerCount = this.accepted.filter((a) => a.player === player && a.t > t - PLAYER_WINDOW).length;
    const globalCount = this.accepted.filter((a) => a.t > t - GLOBAL_WINDOW).length;
    if (playerCount >= 3) return 'player';
    if (globalCount >= 30) return 'global';
    this.accepted.push({ player, t });
    return 'ok';
  }
}

test('Property 7: SpendLimiter matches the sliding-window reference model', () => {
  const iterations = 200;
  for (let seed = 1; seed <= iterations; seed++) {
    const rand = prng(seed);
    let clock = 0;
    const limiter = new SpendLimiter({ now: () => clock });
    const model = new ReferenceModel();
    const players = 1 + Math.floor(rand() * 12);
    const steps = 20 + Math.floor(rand() * 120);
    // Mix of tiny, medium and window-sized gaps to hit boundaries.
    const gaps = [0, 1, 1_000, 30_000, MIN, 5 * MIN, PLAYER_WINDOW - 1, PLAYER_WINDOW, PLAYER_WINDOW + 1, GLOBAL_WINDOW - 1, GLOBAL_WINDOW];
    for (let i = 0; i < steps; i++) {
      const r = rand();
      clock += r < 0.5 ? Math.floor(rand() * 2_000) : gaps[Math.floor(rand() * gaps.length)];
      const player = `p${Math.floor(rand() * players)}`;
      const expected = model.decide(player, clock);
      const actual = limiter.tryAcquire(player);
      assert.equal(actual, expected, `seed=${seed} step=${i} t=${clock} player=${player}`);
    }
  }
});

test('rejected requests are not counted', () => {
  let clock = 0;
  const limiter = new SpendLimiter({ now: () => clock });
  assert.equal(limiter.tryAcquire('a'), 'ok');
  assert.equal(limiter.tryAcquire('a'), 'ok');
  assert.equal(limiter.tryAcquire('a'), 'ok');
  for (let i = 0; i < 10; i++) {
    clock += 1_000;
    assert.equal(limiter.tryAcquire('a'), 'player');
  }
  // First accepted stamp (t=0) leaves the window exactly at 10 minutes.
  clock = PLAYER_WINDOW;
  assert.equal(limiter.tryAcquire('a'), 'ok');
  assert.equal(limiter.tryAcquire('a'), 'ok');
  assert.equal(limiter.tryAcquire('a'), 'ok');
  assert.equal(limiter.tryAcquire('a'), 'player');
});

test('several guest sessions exhaust the global limit', () => {
  let clock = 0;
  const limiter = new SpendLimiter({ now: () => clock });
  // 10 guests x 3 = 30 accepted, spread over time.
  for (let g = 0; g < 10; g++) {
    for (let k = 0; k < 3; k++) {
      clock += 1_000;
      assert.equal(limiter.tryAcquire(`guest-${g}`), 'ok');
    }
  }
  // A fresh guest is blocked by the global limit, not the player limit.
  clock += 1_000;
  assert.equal(limiter.tryAcquire('guest-new'), 'global');
  // An exhausted guest is reported by the player limit.
  assert.equal(limiter.tryAcquire('guest-0'), 'player');
  // After the global window passes, capacity returns.
  clock += GLOBAL_WINDOW;
  assert.equal(limiter.tryAcquire('guest-new'), 'ok');
});
