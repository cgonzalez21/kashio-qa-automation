import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHttpLog, maskBody, maskHeaders } from '../../Utilities/logger';

// Masking is what keeps credentials out of the published report, so it is tested on its own.

test('maskHeaders hides credentials and keeps the scheme', () => {
  const masked = maskHeaders({ Authorization: 'Bearer secret-token', Accept: 'application/json' });
  assert.deepEqual(masked, { Authorization: 'Bearer ******', Accept: 'application/json' });
});

test('maskHeaders hides a credential sent without a scheme', () => {
  assert.deepEqual(maskHeaders({ authorization: 'secret-token' }), { authorization: '******' });
});

test('maskBody hides sensitive keys at any depth, including inside lists', () => {
  const masked = maskBody({ user: 'ana', password: 'p4ss', sessions: [{ token: 'abc', device: 'web' }] });
  assert.deepEqual(masked, { user: 'ana', password: '******', sessions: [{ token: '******', device: 'web' }] });
});

test('formatHttpLog never prints the secrets of an exchange', () => {
  const log = formatHttpLog({
    method: 'POST',
    url: 'https://api.test/login',
    requestHeaders: { Authorization: 'Bearer secret-token' },
    requestBody: { username: 'ana', password: 'p4ss' },
    status: 201,
    responseHeaders: { 'set-cookie': 'session=secret-cookie' },
    responseBody: { token: 'secret-jwt' },
    durationMs: 12,
    attempt: 1,
  });
  for (const secret of ['secret-token', 'p4ss', 'secret-cookie', 'secret-jwt']) {
    assert.ok(!log.includes(secret), `The log contains "${secret}"`);
  }
  assert.ok(log.includes('POST https://api.test/login'));
});
