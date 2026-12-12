// Prints a Markdown summary of the Cucumber JSON report for the GitHub Actions job page:
// totals, duration, and the scenarios that failed or only passed after a retry.
const fs = require('node:fs');

const REPORT_PATH = 'reports/cucumber-report.json';

if (!fs.existsSync(REPORT_PATH)) {
  console.log('## API test results\n\nNo Cucumber report was generated.');
  process.exit(0);
}

const features = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
const attemptsByScenario = new Map();
let durationNs = 0;

for (const feature of features) {
  for (const scenario of feature.elements ?? []) {
    const steps = scenario.steps ?? [];
    durationNs += steps.reduce((total, step) => total + (step.result?.duration ?? 0), 0);
    const passed = steps.every((step) => step.result?.status === 'passed');
    const key = `${feature.uri}:${scenario.line}`;
    const entry = attemptsByScenario.get(key) ?? { name: scenario.name, uri: key, results: [] };
    entry.results.push(passed);
    attemptsByScenario.set(key, entry);
  }
}

const scenarios = [...attemptsByScenario.values()];
const failed = scenarios.filter((scenario) => !scenario.results.at(-1));
const flaky = scenarios.filter((scenario) => scenario.results.at(-1) && scenario.results.includes(false));
const passed = scenarios.length - failed.length;
const flakinessRate = scenarios.length ? ((flaky.length / scenarios.length) * 100).toFixed(1) : '0.0';

const lines = [
  '## API test results',
  '',
  `| Environment | Tags | Scenarios | Passed | Failed | Flaky (passed on retry) | Flakiness rate | Step time |`,
  `|---|---|---|---|---|---|---|---|`,
  `| ${process.env.TEST_ENV ?? 'qa'} | \`${process.env.TAGS ?? 'all'}\` | ${scenarios.length} | ${passed} | ${failed.length} | ${flaky.length} | ${flakinessRate}% | ${(durationNs / 1e9).toFixed(1)} s |`,
];

for (const [title, list] of [
  ['Failed scenarios', failed],
  ['Flaky scenarios', flaky],
]) {
  if (list.length === 0) continue;
  lines.push('', `### ${title}`, '', ...list.map((scenario) => `- ${scenario.name} (\`${scenario.uri}\`)`));
}

console.log(lines.join('\n'));
