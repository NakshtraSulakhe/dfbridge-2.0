import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { of } from 'rxjs';
import { DuplicatePostInterceptor } from '../common/duplicate-post.interceptor';
import { AuthGuard } from '../guards/auth.guard';
import type { AuthRepository } from './auth.repository';

describe('Authentication & Session Security Compatibility', () => {
  it('verifies PHP $2y$ bcrypt hashes via $2b$ normalization', async () => {
    const raw = await bcrypt.hash('TestLegacyPass!2026', 10);
    const phpStyleHash = `$2y$${raw.slice(4)}`;
    const normalized = phpStyleHash.startsWith('$2y$') ? `$2b$${phpStyleHash.slice(4)}` : phpStyleHash;
    assert.equal(await bcrypt.compare('TestLegacyPass!2026', normalized), true);
    assert.equal(await bcrypt.compare('WrongPass', normalized), false);
  });

  it('rejects cookie-authenticated mutating requests without CSRF token (403)', async () => {
    const reflector = new Reflector();
    const jwt = new JwtService({});
    const guard = new AuthGuard(reflector, jwt);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: {},
          cookies: { df_access_token: 'dummy.jwt.token', df_csrf_token: 'abc' },
        }),
      }),
    } as never;

    await assert.rejects(() => guard.canActivate(ctx), ForbiddenException);
  });

  it('rejects tokens whose user_sessions record was logged out', async () => {
    const reflector = new Reflector();
    const jwt = new JwtService({ secret: 'change-me-access-secret-min-32-chars' });
    const token = await jwt.signAsync({
      sub: 17,
      sessionId: 99999,
      user: { id: 17, username: 'Tushar', role: 'admin', permissions: ['*'] },
    });
    const mockRepo = {
      isSessionActive: async () => false,
    } as unknown as AuthRepository;
    const guard = new AuthGuard(reflector, jwt, mockRepo);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'GET',
          headers: { authorization: `Bearer ${token}` },
          cookies: {},
        }),
      }),
    } as never;

    await assert.rejects(() => guard.canActivate(ctx), UnauthorizedException);
  });

  it('blocks duplicate authenticated POST submissions within 15 seconds', () => {
    const interceptor = new DuplicatePostInterceptor();
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          url: '/api/v1/test-action',
          headers: {},
          body: { hello: 'world' },
          user: { id: 17 },
        }),
      }),
    } as never;
    const next = { handle: () => of({ ok: true }) };

    interceptor.intercept(ctx, next);
    assert.throws(() => interceptor.intercept(ctx, next), ConflictException);
  });
});
