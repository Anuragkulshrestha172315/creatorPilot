import { createPublicKey, type JsonWebKey } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError.js';

type Key = JsonWebKey & { kid: string };
export function createIdentityVerifier(clientId: string, fetchImpl = fetch) {
  let keys: Key[] = [];
  let expires = 0;
  let pending: Promise<void> | undefined;
  async function refresh() {
    const response = await fetchImpl('https://www.googleapis.com/oauth2/v3/certs', {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error();
    const body = await response.json();
    if (!Array.isArray(body.keys)) throw Error();
    keys = body.keys;
    const seconds = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? 60);
    expires = Date.now() + Math.min(seconds, 86400) * 1000;
  }
  return async (credential: unknown) => {
    if (!clientId) throw new AppError(503, 'Google sign-in is disabled.');
    const invalid = new AppError(401, 'Google sign-in failed. Try again.');
    if (typeof credential !== 'string' || credential.length > 12000) throw invalid;
    const decoded = jwt.decode(credential, { complete: true });
    if (decoded?.header.alg !== 'RS256' || !decoded.header.kid) throw invalid;
    if (Date.now() >= expires) {
      pending ??= refresh().finally(() => {
        pending = undefined;
      });
      try {
        await pending;
      } catch {
        throw new AppError(503, 'Google verification unavailable.');
      }
    }
    const key = keys.find((k) => k.kid === decoded.header.kid && k.kty === 'RSA');
    if (!key) throw invalid;
    try {
      const claims = jwt.verify(credential, createPublicKey({ key, format: 'jwk' }), {
        algorithms: ['RS256'],
        audience: clientId,
        issuer: ['accounts.google.com', 'https://accounts.google.com'],
      });
      if (
        typeof claims === 'string' ||
        !claims.exp ||
        !claims.sub ||
        typeof claims.sub !== 'string' ||
        claims.email_verified !== true ||
        typeof claims.email !== 'string' ||
        !/^\S+@\S+\.\S+$/.test(claims.email) ||
        (claims.azp && claims.azp !== clientId)
      )
        throw invalid;
      const email = claims.email.toLowerCase();
      return {
        email,
        googleId: claims.sub,
        name: ((typeof claims.name === 'string' && claims.name.trim()) || email.split('@')[0]).slice(0, 100),
        authoritative: email.endsWith('@gmail.com') || Boolean(claims.hd),
      };
    } catch {
      throw invalid;
    }
  };
}
