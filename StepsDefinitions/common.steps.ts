import { Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { findSubsetMismatches } from '../Utilities/objectMatcher';
import { getByPath } from '../Utilities/objectPath';
import { findSchemaErrors } from '../Utilities/schemaValidator';
import { SENT_PAYLOAD_KEY, type ApiWorld } from '../Utilities/support/world';

function responseList(world: ApiWorld): unknown[] {
  const body = world.response.body;
  assert.ok(Array.isArray(body), `Expected an array but received: ${world.response.rawBody}`);
  return body;
}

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

Then('the response matches the {string} schema', function (this: ApiWorld, schemaName: string) {
  const errors = findSchemaErrors(schemaName, this.response.body);
  assert.deepEqual(errors, [], `The response does not match the "${schemaName}" schema`);
});

// Values are compared as text because every feature cell is text; the JSON types of the
// response are enforced separately by the schema steps.
Then(
  'the response field {string} equals {string}',
  function (this: ApiWorld, fieldPath: string, expectedValue: string) {
    assert.equal(String(getByPath(this.response.body, fieldPath)), expectedValue);
  },
);

Then(
  'the response field {string} equals the stored {string}',
  function (this: ApiWorld, fieldPath: string, storedKey: string) {
    assert.deepEqual(getByPath(this.response.body, fieldPath), this.recall(storedKey));
  },
);

Then('the response field {string} is a positive integer', function (this: ApiWorld, fieldPath: string) {
  const value = getByPath(this.response.body, fieldPath);
  assert.ok(Number.isInteger(value) && (value as number) > 0, `"${fieldPath}" is ${JSON.stringify(value)}`);
});

Then('the response reflects the sent payload', function (this: ApiWorld) {
  const mismatches = findSubsetMismatches(this.recall(SENT_PAYLOAD_KEY), this.response.body);
  assert.deepEqual(mismatches, [], 'The response does not reflect the sent payload');
});

Then('the response body is empty', function (this: ApiWorld) {
  const { rawBody } = this.response;
  assert.ok(rawBody === '' || rawBody === 'null', `Expected an empty body but received: ${rawBody}`);
});

Then('the response body contains the text {string}', function (this: ApiWorld, expectedText: string) {
  assert.ok(
    this.response.rawBody.includes(expectedText),
    `Expected the body to contain "${expectedText}" but received: ${this.response.rawBody}`,
  );
});

Then(
  'I store the response field {string} as {string}',
  function (this: ApiWorld, fieldPath: string, storedKey: string) {
    const value = getByPath(this.response.body, fieldPath);
    assert.notEqual(value, undefined, `The response has no "${fieldPath}" field to store`);
    this.remember(storedKey, value);
  },
);

Then('the response is a list with at least {int} item(s)', function (this: ApiWorld, minimumItems: number) {
  const items = responseList(this);
  assert.ok(items.length >= minimumItems, `Expected at least ${minimumItems} item(s) but received ${items.length}`);
});

Then('the response is a list with exactly {int} item(s)', function (this: ApiWorld, expectedItems: number) {
  assert.equal(responseList(this).length, expectedItems);
});

Then('the response list includes {string}', function (this: ApiWorld, expectedItem: string) {
  assert.ok(responseList(this).includes(expectedItem), `"${expectedItem}" is not in ${this.response.rawBody}`);
});

Then('every item in the list matches the {string} schema', function (this: ApiWorld, schemaName: string) {
  const errors = responseList(this).flatMap((item, index) =>
    findSchemaErrors(schemaName, item).map((error) => `[${index}] ${error}`),
  );
  assert.deepEqual(errors, [], `Some items do not match the "${schemaName}" schema`);
});

Then(
  'every item in the list has the field {string} equal to {string}',
  function (this: ApiWorld, fieldPath: string, expectedValue: string) {
    const unexpected = responseList(this)
      .map((item) => String(getByPath(item, fieldPath)))
      .filter((value) => value !== expectedValue);
    assert.deepEqual(unexpected, [], `Some items have a different "${fieldPath}"`);
  },
);

Then('the list is sorted by {string} in {word} order', function (this: ApiWorld, fieldPath: string, order: string) {
  const values = responseList(this).map((item) => Number(getByPath(item, fieldPath)));
  const sorted = [...values].sort((a, b) => (order === 'desc' ? b - a : a - b));
  assert.deepEqual(values, sorted, `The list is not sorted by "${fieldPath}" in ${order} order`);
});

Then(
  'every item in the list has the date {string} between {string} and {string}',
  function (this: ApiWorld, fieldPath: string, startDate: string, endDate: string) {
    const [start, end] = [Date.parse(startDate), Date.parse(`${endDate}T23:59:59.999Z`)];
    const outOfRange = responseList(this)
      .map((item) => String(getByPath(item, fieldPath)))
      .filter((date) => Date.parse(date) < start || Date.parse(date) > end);
    assert.deepEqual(outOfRange, [], `Some items are outside ${startDate}..${endDate}`);
  },
);

Then('the response has no {string} header', function (this: ApiWorld, headerName: string) {
  const headerValue = this.response.headers[headerName.toLowerCase()];
  assert.equal(headerValue, undefined, `Unexpected "${headerName}" header: ${headerValue}`);
});

Then('the response exposes a non-empty field {string}', function (this: ApiWorld, fieldPath: string) {
  const value = getByPath(this.response.body, fieldPath);
  assert.ok(typeof value === 'string' && value.length > 0, `"${fieldPath}" is ${JSON.stringify(value)}`);
});
