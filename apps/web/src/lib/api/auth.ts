import type {
  AuthTokens,
  LoginRequest,
  Profile,
  RequestOtpRequest,
  SignupRequest,
  User,
  VerifyOtpRequest,
} from '@zubbi/types';
import { api, clearTokens, setTokens } from './client';

export interface AuthResponse {
  user: User;
  profile: Profile;
  tokens: AuthTokens;
}

export async function signup(req: SignupRequest): Promise<AuthResponse> {
  const res = await api<AuthResponse>('/auth/signup', {
    method: 'POST',
    body: req,
    anonymous: true,
  });
  setTokens(res.tokens.accessToken, res.tokens.refreshToken);
  return res;
}

export async function login(req: LoginRequest): Promise<AuthResponse> {
  const res = await api<AuthResponse>('/auth/login', {
    method: 'POST',
    body: req,
    anonymous: true,
  });
  setTokens(res.tokens.accessToken, res.tokens.refreshToken);
  return res;
}

export async function requestOtp(req: RequestOtpRequest): Promise<{ sent: true }> {
  return api('/auth/otp/request', { method: 'POST', body: req, anonymous: true });
}

export async function verifyOtp(req: VerifyOtpRequest): Promise<AuthResponse> {
  const res = await api<AuthResponse>('/auth/otp/verify', {
    method: 'POST',
    body: req,
    anonymous: true,
  });
  setTokens(res.tokens.accessToken, res.tokens.refreshToken);
  return res;
}

export async function logout(): Promise<void> {
  try {
    await api('/auth/logout', { method: 'POST' });
  } finally {
    clearTokens();
  }
}

export async function me(): Promise<{ user: User; profile: Profile }> {
  return api('/me');
}
