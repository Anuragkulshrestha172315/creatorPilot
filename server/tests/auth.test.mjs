import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import {
  createAccessToken,
  createRefreshToken,
  createSingleUseToken,
  hashToken,
  recreateRefreshToken,
  tokenHashesMatch,
  verifyAccessToken,
  verifyRefreshToken,
} from '../dist/utils/authTokens.js';
import { classifyRefreshToken } from '../dist/utils/refreshTokenState.js';
import { registerValidators } from '../dist/middleware/authValidators.js';
import { validateRequest } from '../dist/middleware/validateRequest.js';
import { errorMiddleware } from '../dist/middleware/error.middleware.js';
import { comparePassword, hashPassword } from '../dist/utils/password.js';
import {
  forgotPasswordLimiter,
  loginLimiter,
  logoutLimiter,
  refreshLimiter,
  registrationLimiter,
  resendVerificationLimiter,
  resetPasswordLimiter,
  verifyEmailLimiter,
} from '../dist/middleware/authRateLimiters.js';

const accessSecret = 'test-access-secret-that-is-long-enough-to-use';
const refreshSecret = 'test-refresh-secret-that-is-long-enough-to-use';
const testApp = express();
let server;
let baseUrl;

testApp.use(express.json());
testApp.post(
  '/register',
  registerValidators,
  validateRequest,
  (_req, res) => res.status(201).json({ success: true, message: 'Valid input.', data: {} }),
);
const limiterRoutes = [
  ['/limits/login', loginLimiter],
  ['/limits/register', registrationLimiter],
  ['/limits/forgot-password', forgotPasswordLimiter],
  ['/limits/reset-password', resetPasswordLimiter],
  ['/limits/resend-verification', resendVerificationLimiter],
  ['/limits/verify-email', verifyEmailLimiter],
  ['/limits/refresh', refreshLimiter],
  ['/limits/logout', logoutLimiter],
];

for (const [path, limiter] of limiterRoutes) {
  testApp.post(path, limiter, (_req, res) => res.sendStatus(204));
}
testApp.use(errorMiddleware);

before(async () => {
  server = testApp.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('single-use tokens are random 32-byte values and only their hash is stored', () => {
  const first = createSingleUseToken();
  const second = createSingleUseToken();

  assert.equal(Buffer.from(first.token, 'hex').length, 32);
  assert.equal(first.hash, hashToken(first.token));
  assert.notEqual(first.hash, first.token);
  assert.notEqual(first.token, second.token);
  assert.equal(tokenHashesMatch(first.hash, first.hash), true);
  assert.equal(tokenHashesMatch(first.hash, second.hash), false);
  assert.equal(tokenHashesMatch('not-a-hash', first.hash), false);
});

test('access and refresh JWTs contain the required identity and refresh identifier', () => {
  const user = { id: 'user-id', email: 'creator@example.com', sessionVersion: 0 };
  const accessToken = createAccessToken(user, accessSecret);
  const refreshToken = createRefreshToken(user.id, refreshSecret);

  assert.deepEqual(verifyAccessToken(accessToken, accessSecret), user);
  assert.throws(() => verifyAccessToken(accessToken, 'different-secret'));
  assert.equal(refreshToken.expiresAt.getTime() > Date.now(), true);
  assert.equal(verifyRefreshToken(refreshToken.token, refreshSecret).userId, user.id);
  assert.ok(verifyRefreshToken(refreshToken.token, refreshSecret).jti);
  assert.equal(
    recreateRefreshToken(
      user.id,
      refreshToken.jti,
      refreshToken.issuedAt,
      refreshToken.expiresAt,
      refreshSecret,
    ).token,
    refreshToken.token,
  );
});

test('refresh grace accepts only the immediate previous token for ten seconds', () => {
  const now = new Date();
  const currentHash = hashToken('current-token');
  const previousHash = hashToken('previous-token');
  const olderHash = hashToken('older-token');
  const state = {
    currentHash,
    currentExpiresAt: new Date(now.getTime() + 60_000),
    previousHash,
    previousExpiresAt: new Date(now.getTime() + 10_000),
  };

  assert.equal(classifyRefreshToken(previousHash, state, new Date(now.getTime() + 9_000)), 'previous');
  assert.equal(classifyRefreshToken(previousHash, state, new Date(now.getTime() + 10_001)), 'reuse');
  assert.equal(classifyRefreshToken(olderHash, state, new Date(now.getTime() + 1_000)), 'reuse');
});

test('refresh tokens are rejected after logout clears the active session', () => {
  const revokedState = {
    currentHash: null,
    currentExpiresAt: null,
    previousHash: null,
    previousExpiresAt: null,
  };

  assert.equal(classifyRefreshToken(hashToken('logged-out-token'), revokedState, new Date()), 'expired');
});

test('password hashes compare correctly without storing the original password', async () => {
  const password = 'CreatorPass123';
  const passwordHash = await hashPassword(password);

  assert.notEqual(passwordHash, password);
  assert.equal(await comparePassword(password, passwordHash), true);
  assert.equal(await comparePassword('wrong-password', passwordHash), false);
});

test('registration validation returns field-shaped errors and accepts a valid password', async () => {
  const invalidResponse = await fetch(`${baseUrl}/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Creator',
      email: 'creator@example.com',
      password: '12345678',
    }),
  });
  const invalidBody = await invalidResponse.json();

  assert.equal(invalidResponse.status, 400);
  assert.equal(invalidBody.success, false);
  assert.ok(
    invalidBody.errors.some(
      (error) => error.field === 'password' && error.message.includes('letter'),
    ),
  );

  const validResponse = await fetch(`${baseUrl}/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Creator',
      email: 'Creator@Example.com',
      password: 'CreatorPass123',
    }),
  });

  assert.equal(validResponse.status, 201);
});

test('auth routes use independent strict counters and higher refresh/logout limits', async () => {
  const strictRoutes = [
    ['/limits/login', 10],
    ['/limits/register', 5],
    ['/limits/forgot-password', 5],
    ['/limits/reset-password', 5],
    ['/limits/resend-verification', 5],
  ];

  for (const [path, limit] of strictRoutes) {
    for (let request = 0; request < limit; request += 1) {
      const response = await fetch(`${baseUrl}${path}`, { method: 'POST' });
      assert.equal(response.status, 204, `${path} request ${request + 1} should be allowed`);
    }

    const limitedResponse = await fetch(`${baseUrl}${path}`, { method: 'POST' });
    assert.equal(limitedResponse.status, 429, `${path} should enforce its own strict limit`);
  }

  for (let request = 0; request < 11; request += 1) {
    const response = await fetch(`${baseUrl}/limits/verify-email`, { method: 'POST' });
    assert.equal(response.status, 204, 'verify-email should use a separate moderate limit');
  }

  for (const path of ['/limits/refresh', '/limits/logout']) {
    for (let request = 0; request < 100; request += 1) {
      const response = await fetch(`${baseUrl}${path}`, { method: 'POST' });
      assert.equal(response.status, 204, `${path} should allow 100 requests`);
    }

    const limitedResponse = await fetch(`${baseUrl}${path}`, { method: 'POST' });
    assert.equal(limitedResponse.status, 429, `${path} should enforce its own higher limit`);
  }
});
