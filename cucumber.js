// Cucumber configuration. Variable values come from environment variables so the
// same command works locally, in Docker and in CI.
const fs = require('node:fs');
const path = require('node:path');

const parallel = Number(process.env.PARALLEL ?? 1);
// Each environment may add a mandatory tag filter (prod is read-only: "not @write").
// It is combined with the requested tags, so a request can narrow a run but never widen it.
const environmentName = (process.env.TEST_ENV ?? 'qa').toLowerCase();
const environmentPath = path.join(__dirname, 'Utilities', 'environments', `${environmentName}.json`);
const environmentTagFilter = fs.existsSync(environmentPath)
  ? JSON.parse(fs.readFileSync(environmentPath, 'utf8')).tagFilter
  : '';
const tags = [process.env.TAGS, environmentTagFilter]
  .filter(Boolean)
  .map((expression) => `(${expression})`)
  .join(' and ');
// Extra attempts for a failed scenario; a scenario that passes on retry is reported as flaky.
const retry = Number(process.env.RETRY ?? 0);

module.exports = {
  default: {
    paths: ['Features/**/*.feature'],
    requireModule: ['ts-node/register'],
    require: ['Utilities/support/**/*.ts', 'StepsDefinitions/**/*.ts'],
    // Random order proves scenarios do not depend on each other; the seed is printed to reproduce a run.
    order: 'random',
    format: ['progress', 'summary', 'html:reports/cucumber-report.html', 'json:reports/cucumber-report.json'],
    ...(tags ? { tags } : {}),
    ...(parallel > 1 ? { parallel } : {}),
    ...(retry > 0 ? { retry } : {}),
  },
};
