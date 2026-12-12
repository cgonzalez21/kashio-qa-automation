// Stress test: POST /users on GoRest with load growing past normal levels.
// Goal: find the point where the error rate exceeds 5 %, measure how response time
// degrades and confirm how the API applies rate limiting.
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter, Rate } from 'k6/metrics';
import {
  GOREST_BASE_URL,
  STRESS_STAGES,
  STRESS_THRESHOLDS,
  THINK_TIME_SECONDS,
  USER_AGENT,
  vuBucketLabel,
} from '../config/thresholds.js';
import {
  abortIfChallenged,
  currentPhase,
  elapsedSeconds,
  jsonHeaders,
  safeJson,
  summaryWriter,
  uniqueEmail,
} from '../utils/helpers.js';

const STAGE_PHASES = [
  { name: 'stage_1', endsAtSeconds: 60 }, // 0 -> 50 VUs
  { name: 'stage_2', endsAtSeconds: 120 }, // 50 -> 100 VUs
  { name: 'stage_3', endsAtSeconds: 180 }, // 100 -> 200 VUs
];

const rateLimitedRate = new Rate('rate_limited');
const usersCreated = new Counter('users_created');
const rateLimitedResponses = new Counter('rate_limited_responses');
const serverErrors = new Counter('server_errors');

export const options = {
  scenarios: {
    stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: STRESS_STAGES,
      gracefulRampDown: '5s',
    },
  },
  userAgent: USER_AGENT,
  thresholds: STRESS_THRESHOLDS,
};

export function setup() {
  if (!__ENV.GOREST_TOKEN) {
    throw new Error('GOREST_TOKEN is missing. Pass it with -e GOREST_TOKEN=... or as an environment variable.');
  }
}

let firstRateLimitLogged = false;

export default function () {
  // The think time runs in "finally" so a failing iteration can never turn into a tight loop.
  try {
    const activeVus = exec.instance.vusActive;
    const payload = JSON.stringify({
      name: 'K6 Stress User',
      email: uniqueEmail('k6.stress'),
      gender: 'female',
      status: 'active',
    });

    const response = http.post(`${GOREST_BASE_URL}/users`, payload, {
      headers: jsonHeaders(__ENV.GOREST_TOKEN),
      tags: { name: 'create_user', stage: currentPhase(STAGE_PHASES), vus: vuBucketLabel(activeVus) },
    });

    abortIfChallenged(response);

    const rateLimited = response.status === 429;
    rateLimitedRate.add(rateLimited);
    if (response.status === 201) usersCreated.add(1);
    if (rateLimited) rateLimitedResponses.add(1);
    if (response.status >= 500) serverErrors.add(1);

    // Logged once per virtual user: the earliest line marks when rate limiting began.
    if (rateLimited && !firstRateLimitLogged) {
      firstRateLimitLogged = true;
      console.log(
        `first 429 for this VU at ${elapsedSeconds().toFixed(1)} s with ${activeVus} active VUs ` +
          `(limit ${response.headers['X-Ratelimit-Limit']}, retry-after ${response.headers['Retry-After']})`,
      );
    }

    check(response, {
      'status is 201 or 429': (res) => res.status === 201 || res.status === 429,
      'created user has an id': (res) => res.status !== 201 || (safeJson(res) || {}).id > 0,
    });
  } finally {
    sleep(THINK_TIME_SECONDS);
  }
}

export const handleSummary = summaryWriter('stress-test-users');
