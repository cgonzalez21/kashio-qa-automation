import { When, type DataTable } from '@cucumber/cucumber';
import { buildPayload } from '../Utilities/payloadBuilder';
import type { ApiWorld, FakeStoreResource } from '../Utilities/support/world';

// CRUD steps shared by every FakeStore resource (products, carts, users).

When('I request the list of {resource}', async function (this: ApiWorld, resource: FakeStoreResource) {
  this.response = await this.fakeStoreResource(resource).list();
});

When(
  'I request the list of {resource} with limit {int}',
  async function (this: ApiWorld, resource: FakeStoreResource, limit: number) {
    this.response = await this.fakeStoreResource(resource).list({ limit });
  },
);

When(
  'I request the list of {resource} with limit {int} sorted in {word} order',
  async function (this: ApiWorld, resource: FakeStoreResource, limit: number, sort: string) {
    this.response = await this.fakeStoreResource(resource).list({ limit, sort });
  },
);

When('I request the {resource} with id {word}', async function (this: ApiWorld, resource: FakeStoreResource, id: string) {
  this.response = await this.fakeStoreResource(resource).getById(id);
});

When(
  'I request the {resource} with the stored id {string}',
  async function (this: ApiWorld, resource: FakeStoreResource, storedKey: string) {
    this.response = await this.fakeStoreResource(resource).getById(this.recall<number>(storedKey));
  },
);

When('I create a {resource} with:', async function (this: ApiWorld, resource: FakeStoreResource, table: DataTable) {
  const payload = buildPayload(table);
  this.remember('payload', payload);
  this.response = await this.fakeStoreResource(resource).create(payload);
});

When(
  'I create a {resource} with the raw body {string}',
  async function (this: ApiWorld, resource: FakeStoreResource, rawBody: string) {
    this.response = await this.fakeStoreResource(resource).createFromRawBody(rawBody);
  },
);

When(
  'I replace the {resource} with id {word} with:',
  async function (this: ApiWorld, resource: FakeStoreResource, id: string, table: DataTable) {
    const payload = buildPayload(table);
    this.remember('payload', payload);
    this.response = await this.fakeStoreResource(resource).replace(id, payload);
  },
);

When(
  'I partially update the {resource} with id {word} with:',
  async function (this: ApiWorld, resource: FakeStoreResource, id: string, table: DataTable) {
    const payload = buildPayload(table);
    this.remember('payload', payload);
    this.response = await this.fakeStoreResource(resource).update(id, payload);
  },
);

When('I delete the {resource} with id {word}', async function (this: ApiWorld, resource: FakeStoreResource, id: string) {
  this.response = await this.fakeStoreResource(resource).delete(id);
});
