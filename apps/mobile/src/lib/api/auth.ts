import type {
  AuthTokens,
  LoginRequest,
  RequestOtpRequest,
  SignupRequest,
  User,
  VerifyOtpRequest,
} from '@zubbi/types';
import { apiFetch } from './client';
import { saveRefreshToken, setAccessToken, clearSession } from '../auth/session';

export async function signup(payload: SignupRequest): Promise<AuthTokens> {
  const tokens = await apiFetch<AuthTokens>('/auth/signup', {
    method: 'POST',
    body: payload,
    anonymous: true,
  });
  setAccessToken(tokens.accessToken, tokens.accessExpiresIn);
  await saveRefreshToken(tokens.refreshToken);
  return tokens;
}

export async function login(payload: LoginRequest): Promise<AuthTokens> {
  const tokens = await apiFetch<AuthTokens>('/auth/login', {
    method: 'POST',
    body: payload,
    anonymous: true,
  });
  setAccessToken(tokens.accessToken, tokens.accessExpiresIn);
  await saveRefreshToken(tokens.refreshToken);
  return tokens;
}

export async function requestOtp(payload: RequestOtpRequest): Promise<void> {
  await apiFetch('/auth/otp/request', { method: 'POST', body: payload, anonymous: true });
}

export async function verifyOtp(payload: VerifyOtpRequest): Promise<AuthTokens> {
  const tokens = await apiFetch<AuthTokens>('/auth/otp/verify', {
    method: 'POST',
    body: payload,
    anonymous: true,
  });
  setAccessToken(tokens.accessToken, tokens.accessExpiresIn);
  await saveRefreshToken(tokens.refreshToken);
  return tokens;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } catch {
    /* ignore */
  }
  await clearSession();
}

export async function fetchMe(): Promise<User> {
  return apiFetch<User>('/users/me');
}
