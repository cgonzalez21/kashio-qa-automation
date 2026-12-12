// Prints a Markdown report with the key k6 metrics of every summary found in
// performance/results, for the GitHub Actions job page. Besides the numbers, it states in
// plain language what each result means, so the report can be read without knowing k6.
const fs = require('node:fs');
const path = require('node:path');

const RESULTS_DIRECTORY = 'performance/results';
const SUMMARY_SUFFIX = '-summary.json';

// Must mirror JOURNEY_STEPS in performance/config/thresholds.js.
const JOURNEY_STEP_ORDER = ['login', 'list_products', 'view_product', 'add_to_cart', 'view_cart'].map(
  (step) => `http_req_duration{name:${step}}`,
);

const milliseconds = (value) => `${value.toFixed(0)} ms`;
const percent = (rate) => `${(rate * 100).toFixed(2)} %`;

function crossedThresholds(metrics) {
  return Object.entries(metrics)
    .filter(([, metric]) => Object.values(metric.thresholds ?? {}).some((threshold) => !threshold.ok))
    .map(([name]) => name);
}

/** One sentence that explains the outcome of a test to a non-specialist reader. */
function verdict(testName, metrics, blocked, crossed) {
  if (blocked) return 'Blocked by the bot protection of the target: no performance data was collected.';
  if (testName.startsWith('stress')) {
    const limited = metrics.rate_limited_responses?.values.count ?? 0;
    const serverErrors = metrics.server_errors?.values.count ?? 0;
    return (
      `Breaking point reached, as intended: ${limited} requests were rejected by rate limiting (429) ` +
      `and ${serverErrors} failed with a server error (5xx).`
    );
  }
  if (crossed.length === 0) return 'Within the objectives: fast enough and without errors.';
  return `Outside the objectives in: ${crossed.join(', ')}.`;
}

const summaryFiles = fs.existsSync(RESULTS_DIRECTORY)
  ? fs.readdirSync(RESULTS_DIRECTORY).filter((fileName) => fileName.endsWith(SUMMARY_SUFFIX))
  : [];

const lines = ['## k6 performance results', ''];

if (summaryFiles.length === 0) {
  lines.push('No k6 summary was generated.');
} else {
  const verdicts = [];
  const journeys = [];
  lines.push(
    '| Test | Max VUs | Requests | Throughput | P95 | Error rate | Thresholds |',
    '|---|---|---|---|---|---|---|',
  );
  for (const fileName of summaryFiles) {
    const testName = fileName.replace(SUMMARY_SUFFIX, '');
    const { metrics } = JSON.parse(fs.readFileSync(path.join(RESULTS_DIRECTORY, fileName), 'utf8'));
    const blocked = (metrics.bot_protection_challenges?.values.count ?? 0) > 0;
    const crossed = crossedThresholds(metrics);
    lines.push(
      [
        '',
        testName,
        metrics.vus_max.values.max,
        metrics.http_reqs.values.count,
        `${metrics.http_reqs.values.rate.toFixed(1)} req/s`,
        milliseconds(metrics.http_req_duration.values['p(95)']),
        percent(metrics.http_req_failed.values.rate),
        blocked ? 'blocked by bot protection' : crossed.length === 0 ? 'passed' : `${crossed.length} crossed`,
        '',
      ].join(' | ').trim(),
    );
    verdicts.push(`- **${testName}:** ${verdict(testName, metrics, blocked, crossed)}`);
    if (metrics.journey_duration) journeys.push({ testName, metrics });
  }

  lines.push('', '### What the results mean', '', ...verdicts);

  for (const { testName, metrics } of journeys) {
    const journey = metrics.journey_duration.values;
    lines.push(
      '',
      `### User journey: ${testName}`,
      '',
      `A complete journey takes ${milliseconds(journey.med)} for a typical user and ` +
        `${milliseconds(journey['p(95)'])} or less for 95 % of users (response time only, without think time). ` +
        `${percent(metrics.journey_completed.values.rate)} of the journeys were completed.`,
      '',
      '| Step | Typical (median) | P95 | Slowest |',
      '|---|---|---|---|',
    );
    const stepPrefix = 'http_req_duration{name:';
    // k6 stores each request's start time nowhere in the summary, so steps are ordered by
    // the position they hold in the journey: every step waits for the previous one.
    const steps = Object.entries(metrics).filter(([name]) => name.startsWith(stepPrefix));
    steps.sort(([first], [second]) => JOURNEY_STEP_ORDER.indexOf(first) - JOURNEY_STEP_ORDER.indexOf(second));
    for (const [name, metric] of steps) {
      lines.push(
        `| ${name.slice(stepPrefix.length, -1)} | ${milliseconds(metric.values.med)} | ` +
          `${milliseconds(metric.values['p(95)'])} | ${milliseconds(metric.values.max)} |`,
      );
    }
  }

  lines.push(
    '',
    '### How to read this report',
    '',
    '- **Max VUs:** the highest number of simulated users active at the same time.',
    '- **Throughput:** requests the API answered per second. It grows with the number of users until the API cannot keep up.',
    '- **P95:** 95 % of the requests were answered in this time or less. It describes the experience of almost every user and ignores rare outliers.',
    '- **Error rate:** share of requests that did not get a successful answer.',
    '- **Thresholds:** the pass/fail rules of each test. "Crossed" means a rule was not met.',
  );
}

console.log(lines.join('\n'));
