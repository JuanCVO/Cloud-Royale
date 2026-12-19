import { computeArchitectTier } from '../../shared/rules';
import type { LeaderboardEntry, LeaderboardTab, MatchMode, MatchPlayerResult } from '../../shared/types';

const awsTopics = new Set(['aws_compute', 'ai_bedrock', 'aws_storage', 'networking', 'security']);
type Round = { at: number; result: MatchPlayerResult };

// A bounded history for demos without persistent storage. Training is never ranked.
export class SessionResults {
  private rounds: Round[] = [];
  private practice = new Map<string, MatchPlayerResult>();

  record(mode: MatchMode, standings: MatchPlayerResult[], at = Date.now()) {
    for (const result of standings) {
      if (result.isBot) continue;
      if (mode === 'training') {
        this.practice.delete(result.playerId);
        this.practice.set(result.playerId, result);
        if (this.practice.size > 1000) this.practice.delete(this.practice.keys().next().value!);
      } else {
        this.rounds.push({ at, result });
      }
    }
    if (this.rounds.length > 4000) this.rounds.splice(0, this.rounds.length - 4000);
  }

  private aggregate(tab: LeaderboardTab) {
    const aggregate = new Map<string, LeaderboardEntry & { correct: number; total: number }>();
    const weekAgo = Date.now() - 7 * 86400000;
    for (const { at, result: r } of this.rounds) {
      if (tab === 'weekly' && at < weekAgo) continue;
      const row = aggregate.get(r.playerId) ?? {
        rank: 0, playerId: r.playerId, username: r.username, tier: '', avatar: r.skinId,
        matchesPlayed: 0, victories: 0, kills: 0, score: 0, correct: 0, total: 0, accuracy: 0, awsCorrect: 0,
      };
      row.avatar = r.skinId;
      row.matchesPlayed++;
      row.victories += Number(r.finalPosition === 1);
      row.kills += r.kills;
      row.score += r.score;
      row.tier = computeArchitectTier(row.score);
      if (tab === 'aws') {
        for (const [topic, stat] of Object.entries(r.categoryBreakdown)) {
          if (!awsTopics.has(topic)) continue;
          row.correct += stat.correct;
          row.total += stat.total;
        }
        row.awsCorrect = row.correct;
      } else {
        row.correct += r.correctAnswers;
        row.total += r.correctAnswers + r.incorrectAnswers;
      }
      row.accuracy = row.total ? Math.round(100 * row.correct / row.total) : 0;
      aggregate.set(r.playerId, row);
    }
    return aggregate;
  }

  leaderboard(tab: LeaderboardTab) {
    const metric = tab === 'aws' ? 'awsCorrect' : tab === 'accuracy' || tab === 'victories' ? tab : 'score';
    return [...this.aggregate(tab).values()]
      .filter(row => tab !== 'aws' || row.total)
      .sort((a, b) => (b[metric] ?? 0) - (a[metric] ?? 0) || b.score - a.score)
      .slice(0, 50).map((row, i) => ({ ...row, rank: i + 1 }));
  }

  profile(id: string) {
    const row = this.aggregate('global').get(id);
    return row ? { ...row, totalScore: row.score, totalKills: row.kills,
      correctAnswers: row.correct, incorrectAnswers: row.total - row.correct } : null;
  }

  lastPractice(id: string) {
    return this.practice.get(id) ?? null;
  }
}
