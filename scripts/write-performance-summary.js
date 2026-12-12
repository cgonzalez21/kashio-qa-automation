// Prints a Markdown table with the key k6 metrics of every summary found in
// performance/results, for the GitHub Actions job page.
const fs = require('node:fs');
const path = require('node:path');

const RESULTS_DIRECTORY = 'performance/results';
const SUMMARY_SUFFIX = '-summary.json';

const summaryFiles = fs.existsSync(RESULTS_DIRECTORY)
  ? fs.readdirSync(RESULTS_DIRECTORY).filter((fileName) => fileName.endsWith(SUMMARY_SUFFIX))
  : [];

const lines = ['## k6 performance results', ''];

if (summaryFiles.length === 0) {
  lines.push('No k6 summary was generated.');
} else {
  lines.push(
    '| Test | Max VUs | Requests | Throughput | P95 | Error rate | Thresholds |',
    '|---|---|---|---|---|---|---|',
  );
  for (const fileName of summaryFiles) {
    const { metrics } = JSON.parse(fs.readFileSync(path.join(RESULTS_DIRECTORY, fileName), 'utf8'));
    const blocked = (metrics.bot_protection_challenges?.values.count ?? 0) > 0;
    const crossed = Object.entries(metrics)
      .filter(([, metric]) => Object.values(metric.thresholds ?? {}).some((threshold) => !threshold.ok))
      .map(([name]) => name);
    lines.push(
      [
        '',
        fileName.replace(SUMMARY_SUFFIX, ''),
        metrics.vus_max.values.max,
        metrics.http_reqs.values.count,
        `${metrics.http_reqs.values.rate.toFixed(1)} req/s`,
        `${metrics.http_req_duration.values['p(95)'].toFixed(0)} ms`,
        `${(metrics.http_req_failed.values.rate * 100).toFixed(2)} %`,
        blocked ? 'blocked by bot protection' : crossed.length === 0 ? 'passed' : `${crossed.length} crossed`,
        '',
      ].join(' | ').trim(),
    );
  }
}

console.log(lines.join('\n'));
