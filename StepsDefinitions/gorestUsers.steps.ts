import { Given, Then, When } from '@cucumber/cucumber';
import { faker } from '@faker-js/faker';
import assert from 'node:assert/strict';
import type { GoRestUser, GoRestUserPayload } from '../PageObject/Api/gorest/GoRestUsersApi';
import type { ApiWorld, GoRestCredentials } from '../Utilities/support/world';

/** Timestamp plus a random suffix keeps the email unique across parallel runs and reruns. */
function buildUniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${faker.string.alphanumeric(6).toLowerCase()}@example.com`;
}

async function createUser(world: ApiWorld, user: GoRestUserPayload, credentials: GoRestCredentials = 'valid') {
  world.response = await world.goRestUsers(credentials).create(world.rememberSentPayload(user));
  // Registered as soon as it exists so the After hook cleans it up even if a later step fails.
  if (world.response.status === 201) {
    world.goRestUserIdsToCleanUp.push((world.response.body as GoRestUser).id);
  }
}

Given(
  'a unique email with prefix {string} stored as {string}',
  function (this: ApiWorld, prefix: string, storedKey: string) {
    this.remember(storedKey, buildUniqueEmail(prefix));
  },
);

When(
  'I create a GoRest user named {string} with gender {string}, status {string} and the stored email {string}',
  async function (this: ApiWorld, name: string, gender: string, status: string, storedKey: string) {
    await createUser(this, { name, gender, status, email: this.recall<string>(storedKey) });
  },
);

When(
  'I create a GoRest user named {string} with gender {string}, status {string} and email {string}',
  async function (this: ApiWorld, name: string, gender: string, status: string, email: string) {
    await createUser(this, { name, gender, status, email });
  },
);

When(
  'I create a GoRest user named {string} with gender {string}, status {string} and the stored email {string} using {credentials} credentials',
  async function (
    this: ApiWorld,
    name: string,
    gender: string,
    status: string,
    storedKey: string,
    credentials: GoRestCredentials,
  ) {
    await createUser(this, { name, gender, status, email: this.recall<string>(storedKey) }, credentials);
  },
);

When(
  'I update the email of the GoRest user with the stored id {string} to the stored email {string}',
  async function (this: ApiWorld, storedIdKey: string, storedEmailKey: string) {
    const payload = this.rememberSentPayload({ email: this.recall<string>(storedEmailKey) });
    this.response = await this.goRestUsers().update(this.recall<number>(storedIdKey), payload);
  },
);

When('I request the GoRest user with the stored id {string}', async function (this: ApiWorld, storedIdKey: string) {
  this.response = await this.goRestUsers().getById(this.recall<number>(storedIdKey));
});

When('I request the GoRest user with id {word}', async function (this: ApiWorld, userId: string) {
  this.response = await this.goRestUsers().getById(userId);
});

Then(
  'the response reports the field {string} with the message {string}',
  function (this: ApiWorld, field: string, message: string) {
    const errors = this.response.body as Array<{ field: string; message: string }>;
    assert.ok(Array.isArray(errors), `Expected a list of field errors but received: ${this.response.rawBody}`);
    assert.ok(
      errors.some((error) => error.field === field && error.message.includes(message)),
      `No error for field "${field}" with message "${message}" in: ${this.response.rawBody}`,
    );
  },
);
