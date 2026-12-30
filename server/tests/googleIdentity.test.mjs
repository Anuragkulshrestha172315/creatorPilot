import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { createIdentityVerifier } from '../dist/services/googleIdentity.service.js';
test('verify Google signature, issuer, audience, expiry, email and caching', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  let fetched = 0;
  const verify = createIdentityVerifier('test-client', async () => {
    fetched++;
    return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'mock' }] });
  });
  const token = (extra = {}) =>
    jwt.sign(
      {
        sub: 'abc',
        iss: 'https://accounts.google.com',
        aud: 'test-client',
        email: 'user@gmail.com',
        email_verified: true,
        exp: Math.floor(Date.now() / 1000) + 300,
        ...extra,
      },
      privateKey,
      { algorithm: 'RS256', keyid: 'mock' },
    );
  assert.equal((await verify(token())).googleId, 'abc');
  assert.equal((await verify(token({ email: 'user@example.org' }))).authoritative, false);
  for (const invalid of [
    { email_verified: false },
    { aud: 'other' },
    { iss: 'other' },
    { exp: 1 },
    { sub: '' },
  ])
    await assert.rejects(verify(token(invalid)), /failed/);
  await assert.rejects(verify(token().split('.').slice(0, 2).join('.') + '.invalid'), /failed/);
  assert.equal(fetched, 1);
});
