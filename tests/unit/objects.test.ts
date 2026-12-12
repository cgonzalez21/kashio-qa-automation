import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSubsetMismatches } from '../../Utilities/objectMatcher';
import { getByPath, setByPath } from '../../Utilities/objectPath';

test('getByPath reads nested fields and list items', () => {
  const cart = { products: [{ productId: 7, quantity: 2 }], user: { name: 'ana' } };
  assert.equal(getByPath(cart, 'products[0].productId'), 7);
  assert.equal(getByPath(cart, 'user.name'), 'ana');
  assert.equal(getByPath(cart, 'user.missing.deeper'), undefined);
});

test('setByPath creates the objects and lists the path needs', () => {
  const payload: Record<string, unknown> = {};
  setByPath(payload, 'name.firstname', 'Ana');
  setByPath(payload, 'products[0].quantity', 3);
  assert.deepEqual(payload, { name: { firstname: 'Ana' }, products: [{ quantity: 3 }] });
});

test('findSubsetMismatches ignores extra fields of the response', () => {
  assert.deepEqual(findSubsetMismatches({ title: 'Mouse' }, { id: 21, title: 'Mouse' }), []);
});

test('findSubsetMismatches reports the path of every difference', () => {
  const mismatches = findSubsetMismatches(
    { title: 'Mouse', rating: { rate: 5 } },
    { title: 'Keyboard', rating: { rate: 4 } },
  );
  assert.equal(mismatches.length, 2);
  assert.match(mismatches[0], /^title:/);
  assert.match(mismatches[1], /^rating\.rate:/);
});
