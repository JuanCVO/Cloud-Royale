export type SpendDecision = 'ok' | 'player' | 'global';

export interface SpendLimiterOptions {
  now?: () => number;
  perPlayer?: number;
  perPlayerWindowMs?: number;
  global?: number;
  globalWindowMs?: number;
}

/**
 * Sliding-window limiter for Bedrock topic generation spend.
 * Defaults: 3 per player in 10 minutes and 30 global in 60 minutes.
 * A request is counted in both limits only when the decision is 'ok'.
 */
export class SpendLimiter {
  private readonly now: () => number;
  private readonly perPlayer: number;
  private readonly perPlayerWindowMs: number;
  private readonly globalLimit: number;
  private readonly globalWindowMs: number;
  private readonly byPlayer = new Map<string, number[]>();
  private globalStamps: number[] = [];

  constructor(opts: SpendLimiterOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.perPlayer = opts.perPlayer ?? 3;
    this.perPlayerWindowMs = opts.perPlayerWindowMs ?? 10 * 60_000;
    this.globalLimit = opts.global ?? 30;
    this.globalWindowMs = opts.globalWindowMs ?? 60 * 60_000;
  }

  tryAcquire(playerId: string): SpendDecision {
    const t = this.now();
    this.prune(t);

    const playerStamps = this.byPlayer.get(playerId) ?? [];
    if (playerStamps.length >= this.perPlayer) return 'player';
    if (this.globalStamps.length >= this.globalLimit) return 'global';

    playerStamps.push(t);
    this.byPlayer.set(playerId, playerStamps);
    this.globalStamps.push(t);
    return 'ok';
  }

  private prune(t: number): void {
    const globalCutoff = t - this.globalWindowMs;
    this.globalStamps = this.globalStamps.filter((s) => s > globalCutoff);

    const playerCutoff = t - this.perPlayerWindowMs;
    for (const [id, stamps] of this.byPlayer) {
      const kept = stamps.filter((s) => s > playerCutoff);
      if (kept.length === 0) this.byPlayer.delete(id);
      else if (kept.length !== stamps.length) this.byPlayer.set(id, kept);
    }
  }
}
