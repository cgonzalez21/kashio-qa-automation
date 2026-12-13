import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import exec from 'k6/execution';
import { Counter } from 'k6/metrics';
import { COMMON_HEADERS } from '../config/thresholds.js';

const botProtectionChallenges = new Counter('bot_protection_challenges');

export function uniqueEmail(prefix) {
  return `${prefix}.${Date.now()}.${exec.vu.idInTest}.${exec.vu.iterationInScenario}@example.com`;
}

export function jsonHeaders(token) {
  const headers = { ...COMMON_HEADERS, 'Content-Type': 'application/json; charset=utf-8' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function isBotProtectionChallenge(response) {
  return (
    response.headers['Cf-Mitigated'] === 'challenge' ||
    (response.status === 403 && String(response.body).includes('Just a moment'))
  );
}

// A challenge says nothing about performance: end the run as blocked (exit 108), not with false numbers.
export function abortIfChallenged(response) {
  if (!isBotProtectionChallenge(response)) return;
  botProtectionChallenges.add(1);
  exec.test.abort(
    `Blocked by the target's bot protection (status ${response.status}). ` +
      'Run this test from a network the target accepts, such as a local or self-hosted runner.',
  );
}

export function safeJson(response) {
  try {
    return response.json();
  } catch {
    return undefined;
  }
}

// Each virtual user runs in its own JavaScript runtime, so this flag is per virtual user.
let unexpectedResponseLogged = false;

export function logFirstUnexpectedResponse(response, expectedStatuses) {
  if (exec.vu.idInTest !== 1 || expectedStatuses.includes(response.status)) return;
  if (unexpectedResponseLogged) return;
  unexpectedResponseLogged = true;
  console.error(
    `unexpected status ${response.status} (${response.error || 'no transport error'}): ` +
      String(response.body).slice(0, 200).replace(/\s+/g, ' '),
  );
}

export function elapsedSeconds() {
  return (Date.now() - exec.scenario.startTime) / 1000;
}

export function currentPhase(phases) {
  const elapsed = elapsedSeconds();
  const phase = phases.find((candidate) => elapsed < candidate.endsAtSeconds);
  return (phase || phases[phases.length - 1]).name;
}

// Also saves the summary as JSON for the repo and the CI artifact; extraData adds what k6 does not record.
export function summaryWriter(testName, extraData = {}) {
  return function handleSummary(data) {
    return {
      stdout: textSummary(data, { indent: ' ', enableColors: false }),
      [`performance/results/${testName}-summary.json`]: JSON.stringify({ ...data, ...extraData }, null, 2),
    };
  };
}
