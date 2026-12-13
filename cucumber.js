const fs = require('node:fs');
const path = require('node:path');

const parallel = Number(process.env.PARALLEL ?? 1);
// The environment's tag filter is combined with TAGS: a request can narrow a run, never widen it.
const environmentName = (process.env.TEST_ENV ?? 'qa').toLowerCase();
const environmentPath = path.join(__dirname, 'Utilities', 'environments', `${environmentName}.json`);
const environmentTagFilter = fs.existsSync(environmentPath)
  ? JSON.parse(fs.readFileSync(environmentPath, 'utf8')).tagFilter
  : '';
const tags = [process.env.TAGS, environmentTagFilter]
  .filter(Boolean)
  .map((expression) => `(${expression})`)
  .join(' and ');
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
