# Kiro Steering — Cloud Royale Architecture & AWS Standards

## Non-Negotiable Architectural Rules
1. **AWS Cloud-Native Production**: Use Amazon EC2 (persistent WebSocket game server), AWS Amplify Hosting (React/Three.js SPA), Amazon S3 + CloudFront OAC (assets), Amazon Bedrock (Cloud Intelligence Engine), Amazon CloudWatch, AWS Lambda (async jobs), Amazon Cognito, and AWS Secrets Manager.
2. **External Relational DB**: Use Neon PostgreSQL with Drizzle ORM strictly from backend server code (`process.env.DATABASE_URL`). Never replace Neon with Firebase, Supabase, or local SQLite.
3. **Zero Real-Time DB Movement Writes**: Active multiplayer state stays in server RAM at 20Hz; Neon receives only transactional match results, sessions, attempts, and stats.
4. **Competitive Answer Integrity**: Never invoke Amazon Bedrock to grade live competitive answers, and never transmit `correctAnswer` to the client prior to answer submission.
5. **Security & Honesty**: Keep credentials out of source code and frontend bundles; use IAM Roles on EC2/Lambda. Never fabricate competitive leaderboard entries or fake AWS/Neon connectivity.
