import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import exec from 'k6/execution';

/** Email that never repeats: test start time + virtual user + iteration. */
export function uniqueEmail(prefix) {
  return `${prefix}.${Date.now()}.${exec.vu.idInTest}.${exec.vu.iterationInScenario}@example.com`;
}

export function jsonHeaders(token) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** Seconds elapsed since the scenario started. */
export function elapsedSeconds() {
  return (Date.now() - exec.scenario.startTime) / 1000;
}

/** Name of the stage that covers the given moment, from a list of { name, endsAtSeconds }. */
export function currentPhase(phases) {
  const elapsed = elapsedSeconds();
  const phase = phases.find((candidate) => elapsed < candidate.endsAtSeconds);
  return (phase || phases[phases.length - 1]).name;
}

/**
 * Builds a handleSummary function that prints the usual report and also saves the full
 * summary as JSON, so results can be versioned and published as a pipeline artifact.
 */
export function summaryWriter(testName) {
  return function handleSummary(data) {
    return {
      stdout: textSummary(data, { indent: ' ', enableColors: false }),
      [`performance/results/${testName}-summary.json`]: JSON.stringify(data, null, 2),
    };
  };
}
