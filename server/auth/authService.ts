import crypto from 'node:crypto';
import { COSMETIC_SKINS, sanitizeNickname } from '../../shared/rules';
import { saveSessionTokenInNeon, upsertPlayerInNeon } from '../db/client';

export interface VerifiedSession {
  playerId: string;
  username: string;
  skinId: string;
  authProvider: 'guest-session' | 'amazon-cognito';
  expiresAt: number;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const sessionsByTokenHash = new Map<string, VerifiedSession>();
const localSecret = crypto.randomBytes(32).toString('hex');

export function hashSessionToken(token: string): string {
  return crypto
    .createHmac('sha256', process.env.SESSION_SECRET?.trim() || localSecret)
    .update(token)
    .digest('hex');
}

export function getCognitoConfig() {
  const userPoolId = process.env.AWS_COGNITO_USER_POOL_ID?.trim() || null;
  const clientId = process.env.AWS_COGNITO_CLIENT_ID?.trim() || null;
  const region = process.env.AWS_REGION?.trim() || null;
  return {
    configured: Boolean(userPoolId && clientId && region),
    userPoolId,
    clientId,
    region,
  };
}

export async function createGuestSession(params: {
  rawUsername: string;
  skinId?: string;
}): Promise<{ token: string; session: VerifiedSession }> {
  const cleaned = sanitizeNickname(params.rawUsername);
  if (cleaned.length < 2) {
    throw new Error('El nickname debe tener al menos 2 caracteres alfanuméricos.');
  }

  const validSkin = COSMETIC_SKINS.some((s) => s.id === params.skinId)
    ? params.skinId!
    : COSMETIC_SKINS[0].id;

  let playerId: string = crypto.randomUUID();
  let username = cleaned;

  // Persist player identity in Neon PostgreSQL if configured
  const neonPlayer = await upsertPlayerInNeon({
    id: playerId,
    username,
    avatar: validSkin,
  });
  if (neonPlayer) {
    playerId = neonPlayer.id;
    username = neonPlayer.username;
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_MS;

  const session: VerifiedSession = {
    playerId,
    username,
    skinId: validSkin,
    authProvider: 'guest-session',
    expiresAt,
  };

  sessionsByTokenHash.set(tokenHash, session);

  await saveSessionTokenInNeon({
    playerId,
    tokenHash,
    expiresAt: new Date(expiresAt),
  });

  return { token: rawToken, session };
}

export function verifyBearerToken(token: string | undefined | null): VerifiedSession | null {
  if (!token || typeof token !== 'string') return null;
  const trimmed = token.replace(/^Bearer\s+/i, '').trim();
  if (!trimmed) return null;

  const tokenHash = hashSessionToken(trimmed);
  const session = sessionsByTokenHash.get(tokenHash);
  if (!session) return null;

  if (session.expiresAt < Date.now()) {
    sessionsByTokenHash.delete(tokenHash);
    return null;
  }

  return session;
}

export function updateSessionSkin(token: string, skinId: string): VerifiedSession | null {
  const session = verifyBearerToken(token);
  if (!session) return null;
  if (!COSMETIC_SKINS.some((s) => s.id === skinId)) return session;
  session.skinId = skinId;
  return session;
}
