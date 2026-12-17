import { randomUUID } from 'node:crypto';
import type { Profile, User } from '@prisma/client';
import { DEFAULT_ECONOMY_CONFIG } from '@mind/core';
import type { AppConfig } from '../../config.js';
import { conflict, unauthorized } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { createRefreshToken, hashRefreshToken, newRefreshFamilyId } from '../../lib/tokens.js';
import { publicProfile, publicUser } from '../../lib/serializers.js';
import type { AuthRepository } from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

export interface AuthServiceDeps {
  repository: AuthRepository;
  config: AppConfig;
  signAccessToken: (payload: { sub: string; email: string }) => string;
  now?: () => Date;
}

export interface SessionPayload {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: ReturnType<typeof publicUser>;
  profile: ReturnType<typeof publicProfile> | null;
}

// Verified against a throwaway hash when the e-mail is unknown, so the
// response time does not reveal whether an account exists.
let dummyHash: string | undefined;

export function createAuthService(deps: AuthServiceDeps) {
  const { repository, config, signAccessToken } = deps;
  const now = deps.now ?? (() => new Date());

  async function issueSession(user: User, profile: Profile | null): Promise<SessionPayload> {
    const pair = createRefreshToken();
    const familyId = newRefreshFamilyId();
    const expiresAt = new Date(now().getTime() + config.jwt.refreshTtlDays * 86_400_000);
    await repository.createRefreshToken({
      userId: user.id,
      tokenHash: pair.tokenHash,
      familyId,
      expiresAt,
    });
    return {
      accessToken: signAccessToken({ sub: user.id, email: user.email }),
      refreshToken: pair.token,
      tokenType: 'Bearer',
      expiresIn: config.jwt.accessTtlSeconds,
      user: publicUser(user),
      profile: profile ? publicProfile(profile) : null,
    };
  }

  async function register(input: RegisterInput): Promise<SessionPayload> {
    const existing = await repository.findUserByEmail(input.email);
    if (existing) throw conflict('email_in_use', 'Este e-mail já está cadastrado.');
    const passwordHash = await hashPassword(input.password);
    const user = await repository.createUser({
      id: randomUUID(),
      email: input.email,
      passwordHash,
      displayName: input.displayName,
      signupCoins: DEFAULT_ECONOMY_CONFIG.signupBonus.coins,
    });
    return issueSession(user, user.profile);
  }

  async function login(input: LoginInput): Promise<SessionPayload> {
    const user = await repository.findUserByEmail(input.email);
    if (!dummyHash) dummyHash = await hashPassword(randomUUID());
    const hash = user?.passwordHash ?? dummyHash;
    const valid = await verifyPassword(hash, input.password);
    if (!user || !valid) {
      throw unauthorized('E-mail ou senha inválidos.', 'invalid_credentials');
    }
    const full = await repository.findUserById(user.id);
    return issueSession(user, full?.profile ?? null);
  }

  async function refresh(refreshToken: string): Promise<SessionPayload> {
    const tokenHash = hashRefreshToken(refreshToken);
    const stored = await repository.findRefreshTokenByHash(tokenHash);
    if (!stored) throw unauthorized('Sessão inválida.', 'invalid_refresh_token');

    if (stored.revokedAt) {
      // The token was already rotated: someone is replaying an old token.
      // Revoke the whole family so both the attacker and the stolen session die.
      await repository.revokeFamily(stored.familyId);
      throw unauthorized('Sessão revogada. Entre novamente.', 'refresh_reuse_detected');
    }
    if (stored.expiresAt.getTime() <= now().getTime()) {
      throw unauthorized('Sessão expirada. Entre novamente.', 'refresh_expired');
    }

    const user = await repository.findUserById(stored.userId);
    if (!user) {
      await repository.revokeFamily(stored.familyId);
      throw unauthorized('Sessão inválida.', 'invalid_refresh_token');
    }

    const next = createRefreshToken();
    const created = await repository.createRefreshToken({
      userId: user.id,
      tokenHash: next.tokenHash,
      familyId: stored.familyId,
      expiresAt: new Date(now().getTime() + config.jwt.refreshTtlDays * 86_400_000),
    });
    await repository.rotateRefreshToken({ oldId: stored.id, newTokenId: created.id });

    return {
      accessToken: signAccessToken({ sub: user.id, email: user.email }),
      refreshToken: next.token,
      tokenType: 'Bearer',
      expiresIn: config.jwt.accessTtlSeconds,
      user: publicUser(user),
      profile: user.profile ? publicProfile(user.profile) : null,
    };
  }

  async function logout(refreshToken: string): Promise<void> {
    const stored = await repository.findRefreshTokenByHash(hashRefreshToken(refreshToken));
    // Always succeed: logging out must not reveal whether a token existed.
    if (stored && !stored.revokedAt) await repository.revokeToken(stored.id);
  }

  async function me(userId: string) {
    const user = await repository.findUserById(userId);
    if (!user) throw unauthorized('Usuário não encontrado.', 'invalid_token');
    return {
      user: publicUser(user),
      profile: user.profile ? publicProfile(user.profile) : null,
    };
  }

  return { register, login, refresh, logout, me };
}

export type AuthService = ReturnType<typeof createAuthService>;
