import { After, Before, setDefaultTimeout } from '@cucumber/cucumber';
import { request } from 'playwright';
import { config } from '../config';
import type { ApiWorld } from './world';

// 204: deleted now. 404: the scenario already deleted it.
const CLEANED_UP_STATUSES: ReadonlySet<number> = new Set([204, 404]);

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
    // A failed deletion never hides the scenario result: it is noted in the report and the
    // remaining users are still deleted.
    for (const userId of this.goRestUserIdsToCleanUp) {
      try {
        const { status } = await this.goRestUsers().delete(userId);
        if (!CLEANED_UP_STATUSES.has(status)) {
          this.note(`CLEANUP WARNING: GoRest user ${userId} was not deleted (status ${status}).`);
        }
      } catch (error) {
        this.note(`CLEANUP WARNING: GoRest user ${userId} was not deleted (${String(error)}).`);
      }
    }
  } finally {
    await this.requestContext?.dispose();
  }
});
