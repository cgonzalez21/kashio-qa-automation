import { defineParameterType } from '@cucumber/cucumber';
import type { FakeStoreResource, GoRestCredentials } from './world';

// Lets steps read naturally in singular or plural: "the product", "the list of products".
defineParameterType({
  name: 'resource',
  regexp: /products?|carts?|users?/,
  transformer: (text: string): FakeStoreResource =>
    (text.endsWith('s') ? text : `${text}s`) as FakeStoreResource,
});

defineParameterType({
  name: 'credentials',
  regexp: /valid|missing|invalid|tampered|basic-scheme|schemeless/,
  transformer: (text: string): GoRestCredentials => text as GoRestCredentials,
});
