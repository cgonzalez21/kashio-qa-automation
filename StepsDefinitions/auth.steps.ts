import { When } from '@cucumber/cucumber';
import type { ApiWorld } from '../Utilities/support/world';

When(
  'I log in with username {string} and password {string}',
  async function (this: ApiWorld, username: string, password: string) {
    this.response = await this.fakeStore.auth.login(username, password);
  },
);
