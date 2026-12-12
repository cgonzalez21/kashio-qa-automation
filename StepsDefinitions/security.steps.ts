import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { config } from '../Utilities/config';
import { decodeJwt } from '../Utilities/jwt';
import type { ApiWorld, GoRestCredentials } from '../Utilities/support/world';

/** Tolerance between the token's issue time and this machine's clock. */
const RECENT_TOKEN_WINDOW_SECONDS = 300;
const LOGIN_ATTEMPT_STATUSES_KEY = 'loginAttemptStatuses';

function decodeResponseToken(world: ApiWorld) {
  return decodeJwt((world.response.body as { token: string }).token);
}

// --- Token (JWT) inspection ---

Then('the token header field {string} equals {string}', function (this: ApiWorld, field: string, expected: string) {
  assert.equal(String(decodeResponseToken(this).header[field]), expected);
});

Then('the token payload field {string} equals {string}', function (this: ApiWorld, claim: string, expected: string) {
  assert.equal(String(decodeResponseToken(this).payload[claim]), expected);
});

Then('the token payload has no {string} claim', function (this: ApiWorld, claim: string) {
  const { payload } = decodeResponseToken(this);
  assert.ok(!(claim in payload), `The token carries "${claim}": ${JSON.stringify(payload[claim])}`);
});

Then('the token payload identifies a user and its issue time', function (this: ApiWorld) {
  const { sub, iat } = decodeResponseToken(this).payload as { sub: number; iat: number };
  assert.ok(Number.isInteger(sub) && sub > 0, `"sub" is ${JSON.stringify(sub)}`);
  const ageSeconds = Math.abs(Date.now() / 1000 - iat);
  assert.ok(ageSeconds < RECENT_TOKEN_WINDOW_SECONDS, `"iat" is ${ageSeconds.toFixed(0)} s away from now`);
});

// --- Brute force ---

When(
  'I attempt to log in {int} times as {string} with wrong passwords',
  async function (this: ApiWorld, attempts: number, username: string) {
    const statuses: number[] = [];
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const response = await this.fakeStore.auth.login(username, `wrong-password-${attempt}`);
      statuses.push(response.status);
    }
    this.remember(LOGIN_ATTEMPT_STATUSES_KEY, statuses);
  },
);

Then('every login attempt was answered with status {int}', function (this: ApiWorld, expectedStatus: number) {
  const statuses = this.recall<number[]>(LOGIN_ATTEMPT_STATUSES_KEY);
  assert.deepEqual(
    statuses,
    statuses.map(() => expectedStatus),
  );
});

// --- Rate limiting ---

Then(
  'the response reports a rate limit of at least {int} call(s) with a valid remaining count',
  function (this: ApiWorld, minimumLimit: number) {
    const limit = Number(this.response.headers['x-ratelimit-limit']);
    const remaining = Number(this.response.headers['x-ratelimit-remaining']);
    assert.ok(
      Number.isInteger(limit) && limit >= minimumLimit,
      `x-ratelimit-limit is "${this.response.headers['x-ratelimit-limit']}"`,
    );
    assert.ok(
      Number.isInteger(remaining) && remaining >= 0 && remaining < limit,
      `x-ratelimit-remaining is "${this.response.headers['x-ratelimit-remaining']}" for a limit of ${limit}`,
    );
  },
);

// --- GoRest access control and transport ---

When(
  'I request the list of GoRest users using {credentials} credentials',
  async function (this: ApiWorld, credentials: GoRestCredentials) {
    this.response = await this.goRestUsers(credentials).list();
  },
);

When(
  'I try to {word} the GoRest user with the stored id {string} using {credentials} credentials',
  async function (this: ApiWorld, action: string, storedIdKey: string, credentials: GoRestCredentials) {
    const users = this.goRestUsers(credentials);
    const userId = this.recall<number>(storedIdKey);
    const actions: Record<string, () => Promise<typeof this.response>> = {
      read: () => users.getById(userId),
      delete: () => users.delete(userId),
    };
    assert.ok(action in actions, `Unknown action "${action}". Use one of: ${Object.keys(actions).join(', ')}`);
    this.response = await actions[action]();
  },
);

When(
  'I try to rename to {string} the GoRest user with the stored id {string} using {credentials} credentials',
  async function (this: ApiWorld, newName: string, storedIdKey: string, credentials: GoRestCredentials) {
    const payload = this.rememberSentPayload({ name: newName });
    this.response = await this.goRestUsers(credentials).update(this.recall<number>(storedIdKey), payload);
  },
);

When('I request the list of GoRest users over plain HTTP', async function (this: ApiWorld) {
  const insecureBaseUrl = config.goRestBaseUrl.replace('https://', 'http://');
  this.response = await this.goRestUsers('missing', insecureBaseUrl).listWithoutFollowingRedirects();
});
