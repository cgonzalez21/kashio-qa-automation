import { When } from '@cucumber/cucumber';
import type { ApiWorld } from '../Utilities/support/world';

When('I request the product categories', async function (this: ApiWorld) {
  this.response = await this.fakeStore.products.listCategories();
});

When('I request the products in the category {string}', async function (this: ApiWorld, category: string) {
  this.response = await this.fakeStore.products.listByCategory(category);
});
