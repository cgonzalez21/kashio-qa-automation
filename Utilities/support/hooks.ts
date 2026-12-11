import { After, Before, setDefaultTimeout } from '@cucumber/cucumber';
import { request } from 'playwright';
import { config } from '../config';
import type { ApiWorld } from './world';

// Leaves room for a step to exhaust its retries before Cucumber aborts it.
setDefaultTimeout(config.requestTimeoutMs * (config.requestRetries + 1) + 5_000);

Before(async function (this: ApiWorld) {
  const requestContext = await request.newContext({
    extraHTTPHeaders: { Accept: 'application/json' },
  });
  this.initializeApis(requestContext);
});

After(async function (this: ApiWorld) {
  try {
    // Removes the users the scenario created so every run starts from a clean state.
    for (const userId of this.goRestUserIdsToCleanUp) {
      await this.goRestUsers().delete(userId);
    }
  } finally {
    await this.requestContext?.dispose();
  }
});
