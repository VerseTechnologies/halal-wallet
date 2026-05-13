/**
 * Tests for OvhAiError + classifyHttpStatus mapping. These must match the
 * retry-loop's TRANSIENT list in OvhAiClient — adding a kind here without
 * updating the client risks silently dropping retries.
 */
import { describe, it, expect } from 'vitest';

import {
  OvhAiError,
  classifyHttpStatus,
} from '../src/ovh/errors.js';

describe('classifyHttpStatus', () => {
  it('maps 401 → auth', () => {
    expect(classifyHttpStatus(401)).toBe('auth');
  });

  it('maps 403 → auth', () => {
    expect(classifyHttpStatus(403)).toBe('auth');
  });

  it('maps 408 → timeout', () => {
    expect(classifyHttpStatus(408)).toBe('timeout');
  });

  it('maps 504 → timeout', () => {
    expect(classifyHttpStatus(504)).toBe('timeout');
  });

  it('maps 429 → rate_limit', () => {
    expect(classifyHttpStatus(429)).toBe('rate_limit');
  });

  it('maps 500 → server_error', () => {
    expect(classifyHttpStatus(500)).toBe('server_error');
  });

  it('maps 502 → server_error', () => {
    expect(classifyHttpStatus(502)).toBe('server_error');
  });

  it('maps 503 → server_error', () => {
    expect(classifyHttpStatus(503)).toBe('server_error');
  });

  it('maps unknown statuses → unknown', () => {
    expect(classifyHttpStatus(418)).toBe('unknown');
    expect(classifyHttpStatus(200)).toBe('unknown');
  });
});

describe('OvhAiError — bearer-token sanitisation in constructor', () => {
  it('strips Bearer ey... tokens from the message', () => {
    const e = new OvhAiError(
      'unknown',
      'OVH 500: rejected request Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
    );
    expect(e.message).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(e.message).toContain('Bearer [REDACTED]');
  });

  it('strips OVH_AI_API_KEY=<value> env-var leaks', () => {
    const e = new OvhAiError(
      'unknown',
      'dotenv loaded OVH_AI_API_KEY=eyABC.def.ghi from .env',
    );
    expect(e.message).not.toContain('eyABC.def.ghi');
    expect(e.message).toContain('OVH_AI_API_KEY=[REDACTED]');
  });
});
