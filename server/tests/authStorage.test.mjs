import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { authRouter } from '../dist/routes/auth.routes.js';
import { errorMiddleware } from '../dist/middleware/error.middleware.js';

test('login fails promptly and safely while the account database is offline', async (t) => {
  const app = express();
  app.use(authRouter);
  app.get('/unavailable', () => {
    const error = new Error('private database details');
    error.name = 'MongoServerSelectionError';
    throw error;
  });
  app.use(errorMiddleware);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const path of ['/google', '/login', '/unavailable']) {
    const response = await fetch(base + path, {
      method: path === '/unavailable' ? 'GET' : 'POST',
      signal: AbortSignal.timeout(2500),
    });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('set-cookie'), null);
    const { message } = await response.json();
    assert.match(message, /temporarily unavailable/);
    assert.doesNotMatch(message, /private database details/);
  }
  assert.equal((await fetch(base + '/google')).status, 200);
});
