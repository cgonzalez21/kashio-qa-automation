import { Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { findSchemaErrors } from '../Utilities/schemaValidator';
import type { ApiWorld } from '../Utilities/support/world';

Then('the response status code is {int}', function (this: ApiWorld, expectedStatus: number) {
  assert.equal(
    this.response.status,
    expectedStatus,
    `Expected status ${expectedStatus} but received ${this.response.status}. Body: ${this.response.rawBody}`,
  );
});

Then(
  'the response header {string} contains {string}',
  function (this: ApiWorld, headerName: string, expectedFragment: string) {
    const headerValue = this.response.headers[headerName.toLowerCase()];
    assert.ok(headerValue, `The response has no "${headerName}" header`);
    assert.ok(
      headerValue.includes(expectedFragment),
      `Header "${headerName}" is "${headerValue}" and does not contain "${expectedFragment}"`,
    );
  },
);

Then('the response is a list with at least {int} item(s)', function (this: ApiWorld, minimumItems: number) {
  const body = this.response.body;
  assert.ok(Array.isArray(body), `Expected an array but received: ${this.response.rawBody}`);
  assert.ok(
    body.length >= minimumItems,
    `Expected at least ${minimumItems} item(s) but received ${body.length}`,
  );
});

Then('the response matches the {string} schema', function (this: ApiWorld, schemaName: string) {
  const errors = findSchemaErrors(schemaName, this.response.body);
  assert.deepEqual(errors, [], `The response does not match the "${schemaName}" schema`);
});

Then('every item in the list matches the {string} schema', function (this: ApiWorld, schemaName: string) {
  const items = this.response.body as unknown[];
  const errors = items.flatMap((item, index) =>
    findSchemaErrors(schemaName, item).map((error) => `[${index}] ${error}`),
  );
  assert.deepEqual(errors, [], `Some items do not match the "${schemaName}" schema`);
});

Then('the response field {string} equals {int}', function (this: ApiWorld, fieldName: string, expectedValue: number) {
  const body = this.response.body as Record<string, unknown>;
  assert.equal(body[fieldName], expectedValue);
});

Then('the response body is empty', function (this: ApiWorld) {
  const { rawBody } = this.response;
  assert.ok(rawBody === '' || rawBody === 'null', `Expected an empty body but received: ${rawBody}`);
});
