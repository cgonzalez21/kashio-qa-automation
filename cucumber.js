// Cucumber configuration. Variable values come from environment variables so the
// same command works locally, in Docker and in CI.
const parallel = Number(process.env.PARALLEL ?? 1);
const tags = process.env.TAGS;
// Extra attempts for a failed scenario; a scenario that passes on retry is reported as flaky.
const retry = Number(process.env.RETRY ?? 0);

module.exports = {
  default: {
    paths: ['Features/**/*.feature'],
    requireModule: ['ts-node/register'],
    require: ['Utilities/support/**/*.ts', 'StepsDefinitions/**/*.ts'],
    // Random order proves scenarios do not depend on each other; the seed is printed to reproduce a run.
    order: 'random',
    format: [
      'progress',
      'summary',
      'html:reports/cucumber-report.html',
      'json:reports/cucumber-report.json',
    ],
    ...(tags ? { tags } : {}),
    ...(parallel > 1 ? { parallel } : {}),
    ...(retry > 0 ? { retry } : {}),
  },
};
