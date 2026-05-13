import type {
  AuthTokens,
  LoginRequest,
  Profile,
  RequestOtpRequest,
  SignupRequest,
  User,
  VerifyOtpRequest,
} from '@zubbi/types';
import { apiFetch } from './client';
import { saveRefreshToken, setAccessToken, clearSession } from '../auth/session';

/**
 * API now returns `{ user, profile, tokens }` from signup/login/otp-verify.
 * We persist `tokens.refreshToken` to SecureStore and keep `tokens.accessToken`
 * in memory. Callers receive the full envelope so the AuthContext can hydrate
 * `user`/`profile` without a follow-up `GET /me` round-trip.
 */
export interface AuthEnvelope {
  user: User;
  profile: Profile;
  tokens: AuthTokens;
}

async function storeTokens(tokens: AuthTokens): Promise<void> {
  setAccessToken(tokens.accessToken, tokens.accessExpiresIn);
  await saveRefreshToken(tokens.refreshToken);
}

export async function signup(payload: SignupRequest): Promise<AuthEnvelope> {
  const res = await apiFetch<AuthEnvelope>('/auth/signup', {
    method: 'POST',
    body: payload,
    anonymous: true,
  });
  await storeTokens(res.tokens);
  return res;
}

export async function login(payload: LoginRequest): Promise<AuthEnvelope> {
  const res = await apiFetch<AuthEnvelope>('/auth/login', {
    method: 'POST',
    body: payload,
    anonymous: true,
  });
  await storeTokens(res.tokens);
  return res;
}

export async function requestOtp(payload: RequestOtpRequest): Promise<void> {
  await apiFetch('/auth/otp/request', { method: 'POST', body: payload, anonymous: true });
}

export async function verifyOtp(payload: VerifyOtpRequest): Promise<AuthEnvelope> {
  const res = await apiFetch<AuthEnvelope>('/auth/otp/verify', {
    method: 'POST',
    body: payload,
    anonymous: true,
  });
  await storeTokens(res.tokens);
  return res;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } catch {
    /* ignore */
  }
  await clearSession();
}

export interface MeResponse {
  user: User;
  profile: Profile;
}

export async function fetchMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>('/me');
}
