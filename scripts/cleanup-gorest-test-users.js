// Deletes only the users the stress test created (by email pattern), pacing itself with the rate limit.
const fs = require('node:fs');

if (fs.existsSync('.env')) process.loadEnvFile('.env');

const BASE_URL = process.env.GOREST_BASE_URL || 'https://gorest.co.in/public/v2';
const TOKEN = process.env.GOREST_TOKEN;
const EMAIL_FILTER = 'k6.stress.';
// Must mirror uniqueEmail('k6.stress') in performance/utils/helpers.js.
const TEST_EMAIL_PATTERN = /^k6\.stress\.\d+\.\d+\.\d+@example\.com$/;
const PAGE_SIZE = 100;
const DEFAULT_WAIT_SECONDS = 5;
const MAX_ATTEMPTS_PER_REQUEST = 30;

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

async function request(method, path) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_REQUEST; attempt += 1) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { Accept: 'application/json', Authorization: `Bearer ${TOKEN}` },
    });
    if (response.status !== 429) return response;
    const waitSeconds =
      Number(response.headers.get('retry-after')) ||
      Number(response.headers.get('x-ratelimit-reset')) ||
      DEFAULT_WAIT_SECONDS;
    await sleep(waitSeconds);
  }
  throw new Error(`${method} ${path} was still rate limited after ${MAX_ATTEMPTS_PER_REQUEST} attempts`);
}

async function main() {
  if (!TOKEN) throw new Error('GOREST_TOKEN is missing. Set it in .env or as an environment variable.');

  let deleted = 0;
  let failed = 0;

  // Page 1 is read again after each batch: deleting shifts the remaining users forward.
  for (;;) {
    const listResponse = await request(
      'GET',
      `/users?email=${encodeURIComponent(EMAIL_FILTER)}&per_page=${PAGE_SIZE}&page=1`,
    );
    if (!listResponse.ok) throw new Error(`Listing test users failed with status ${listResponse.status}`);

    const users = (await listResponse.json()).filter((user) => TEST_EMAIL_PATTERN.test(user.email));
    if (users.length === 0) break;

    let deletedInBatch = 0;
    for (const user of users) {
      const response = await request('DELETE', `/users/${user.id}`);
      if (response.status === 204 || response.status === 404) {
        deletedInBatch += 1;
      } else {
        failed += 1;
        console.error(`Could not delete user ${user.id}: status ${response.status}`);
      }
    }
    deleted += deletedInBatch;
    console.log(`Deleted ${deleted} test users so far`);

    if (deletedInBatch === 0) break;
  }

  console.log(`Cleanup finished: ${deleted} test users deleted, ${failed} failed.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
