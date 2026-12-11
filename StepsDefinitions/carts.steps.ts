import { When } from '@cucumber/cucumber';
import type { ApiWorld } from '../Utilities/support/world';

When('I request the carts of the user with id {word}', async function (this: ApiWorld, userId: string) {
  this.response = await this.fakeStore.carts.listByUser(userId);
});

When(
  'I request the carts dated between {string} and {string}',
  async function (this: ApiWorld, startDate: string, endDate: string) {
    this.response = await this.fakeStore.carts.listByDateRange(startDate, endDate);
  },
);
