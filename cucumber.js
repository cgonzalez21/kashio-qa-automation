// Cucumber configuration. Variable values come from environment variables so the
// same command works locally, in Docker and in CI.
const parallel = Number(process.env.PARALLEL ?? 1);
const tags = process.env.TAGS;

module.exports = {
  default: {
    paths: ['Features/**/*.feature'],
    requireModule: ['ts-node/register'],
    require: ['Utilities/support/**/*.ts', 'StepsDefinitions/**/*.ts'],
    format: [
      'progress',
      'summary',
      'html:reports/cucumber-report.html',
      'json:reports/cucumber-report.json',
    ],
    ...(tags ? { tags } : {}),
    ...(parallel > 1 ? { parallel } : {}),
  },
};
