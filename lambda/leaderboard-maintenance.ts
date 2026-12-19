/**
 * AWS Lambda Function: Scheduled Leaderboard & Session Maintenance
 * Triggered by Amazon EventBridge on a schedule to purge expired guest sessions
 * and refresh materialized leaderboard metrics in Neon PostgreSQL.
 */
import { neon } from '@neondatabase/serverless';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

async function resolveDatabaseUrl(): Promise<string> {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const secretName = process.env.AWS_SECRET_NAME;
  const region = process.env.AWS_REGION || 'us-east-1';
  if (!secretName) throw new Error('DATABASE_URL or AWS_SECRET_NAME must be configured.');

  const sm = new SecretsManagerClient({ region });
  const res = await sm.send(new GetSecretValueCommand({ SecretId: secretName }));
  const parsed = JSON.parse(res.SecretString || '{}') as { DATABASE_URL?: string };
  if (!parsed.DATABASE_URL) throw new Error('DATABASE_URL missing inside AWS Secret.');
  return parsed.DATABASE_URL;
}

export const handler = async () => {
  const dbUrl = await resolveDatabaseUrl();
  const sql = neon(dbUrl);

  // Purge expired sessions
  const purged = await sql`
    DELETE FROM player_sessions
    WHERE expires_at < NOW()
    RETURNING id
  `;

  // Read top 10 competitive snapshot count for CloudWatch logging
  const stats = await sql`
    SELECT COUNT(*)::int AS total_ranked_players
    FROM player_stats
    WHERE matches_played > 0
  `;

  console.log(
    JSON.stringify({
      event: 'leaderboard_maintenance_complete',
      purgedSessions: purged.length,
      totalRankedPlayers: stats[0]?.total_ranked_players ?? 0,
      timestamp: new Date().toISOString(),
    })
  );

  return {
    statusCode: 200,
    purgedSessions: purged.length,
    totalRankedPlayers: stats[0]?.total_ranked_players ?? 0,
  };
};
