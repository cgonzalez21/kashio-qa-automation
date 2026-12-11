import { When } from '@cucumber/cucumber';
import type { ApiWorld } from '../Utilities/support/world';

When('I request the product list', async function (this: ApiWorld) {
  this.response = await this.products.list();
});

When('I request the product list with limit {int}', async function (this: ApiWorld, limit: number) {
  this.response = await this.products.list({ limit });
});

When('I request the product with id {int}', async function (this: ApiWorld, productId: number) {
  this.response = await this.products.getById(productId);
});
