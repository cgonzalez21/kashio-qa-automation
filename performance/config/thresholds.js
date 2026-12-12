// Shared configuration for the k6 tests: targets, load shapes and thresholds.

export const FAKESTORE_BASE_URL = __ENV.FAKESTORE_BASE_URL || 'https://fakestoreapi.com';
export const GOREST_BASE_URL = __ENV.GOREST_BASE_URL || 'https://gorest.co.in/public/v2';

/**
 * The load generator identifies itself honestly instead of imitating a browser, and
 * accepts compressed responses like any real client does.
 */
export const USER_AGENT = __ENV.K6_USER_AGENT || 'qa-automation-k6-load-test/1.0';
export const COMMON_HEADERS = { Accept: 'application/json', 'Accept-Encoding': 'gzip, br' };

/** k6 exit code used when the target's bot protection refuses the load generator. */
export const BLOCKED_EXIT_CODE = 108;

/** Pause between iterations of a virtual user, simulating a person reading the page. */
export const THINK_TIME_SECONDS = 1;

/** Service level objectives requested for normal load. */
export const SLO = { p95Ms: 500, maxErrorRate: 0.01 };

/** Error rate from which the system is considered broken in the stress test. */
export const BREAKING_ERROR_RATE = 0.05;

export const LOAD_START_VUS = 1;
export const LOAD_STAGES = [
  { duration: '30s', target: 50 }, // ramp up
  { duration: '1m', target: 50 }, // steady load
  { duration: '30s', target: 0 }, // ramp down
];

export const STRESS_STAGES = [
  { duration: '1m', target: 50 },
  { duration: '1m', target: 100 },
  { duration: '1m', target: 200 },
];

export const SPIKE_START_VUS = 10;
export const SPIKE_STAGES = [
  { duration: '30s', target: 10 }, // baseline
  { duration: '5s', target: 100 }, // sudden spike
  { duration: '25s', target: 100 },
  { duration: '5s', target: 10 }, // drop
  { duration: '55s', target: 10 }, // recovery
];

// The journey runs at a light, steady load: its goal is to time a complete user flow,
// not to find the limits of the API.
export const JOURNEY_START_VUS = 1;
export const JOURNEY_STAGES = [
  { duration: '20s', target: 10 }, // ramp up
  { duration: '1m', target: 10 }, // steady load
  { duration: '10s', target: 0 }, // ramp down
];

/** Steps of the shopper journey, in order. Each one is a single request. */
export const JOURNEY_STEPS = ['login', 'list_products', 'view_product', 'add_to_cart', 'view_cart'];

export function durationToSeconds(duration) {
  const match = /^(\d+)(s|m)$/.exec(duration);
  if (!match) throw new Error(`Unsupported duration "${duration}"`);
  return Number(match[1]) * (match[2] === 'm' ? 60 : 1);
}

/** Time-weighted average of virtual users across all stages (each ramp is linear). */
export function averageVus(startVus, stages) {
  let previousTarget = startVus;
  let vuSeconds = 0;
  let totalSeconds = 0;
  for (const stage of stages) {
    const seconds = durationToSeconds(stage.duration);
    vuSeconds += ((previousTarget + stage.target) / 2) * seconds;
    totalSeconds += seconds;
    previousTarget = stage.target;
  }
  return vuSeconds / totalSeconds;
}

/**
 * Minimum acceptable throughput, derived instead of guessed:
 *   requests per second = average VUs / (response time + think time)
 * The response time used is the P95 objective, the slowest the API may be while still
 * meeting its SLO, so a lower throughput means the API is slower than agreed.
 */
export function minimumThroughput(startVus, stages) {
  const slowestIterationSeconds = SLO.p95Ms / 1000 + THINK_TIME_SECONDS;
  return Math.floor(averageVus(startVus, stages) / slowestIterationSeconds);
}

/**
 * Stops the test early when most requests fail (for example, when the target blocks the
 * load generator): there is nothing to measure and no reason to keep sending traffic.
 */
const ABORT_WHEN_MOSTLY_FAILING = { threshold: 'rate<0.5', abortOnFail: true, delayAbortEval: '15s' };

export const LOAD_THRESHOLDS = {
  http_req_duration: [`p(95)<${SLO.p95Ms}`],
  http_req_failed: [`rate<${SLO.maxErrorRate}`, ABORT_WHEN_MOSTLY_FAILING],
  http_reqs: [`rate>${minimumThroughput(LOAD_START_VUS, LOAD_STAGES)}`],
  checks: ['rate>0.99'],
};

// A spike is allowed to be slower than normal load, but it must not start failing.
export const SPIKE_THRESHOLDS = {
  http_req_duration: ['p(95)<1000'],
  http_req_failed: [`rate<${SLO.maxErrorRate}`, ABORT_WHEN_MOSTLY_FAILING],
  'http_req_duration{phase:recovery}': [`p(95)<${SLO.p95Ms}`],
  'http_req_duration{phase:baseline}': [`p(95)<${SLO.p95Ms}`],
  'http_req_duration{phase:spike}': ['p(95)<1000'],
};

/** Buckets of active VUs used to locate the breaking point of the stress test. */
export const STRESS_VU_BUCKET_SIZE = 10;
export const STRESS_MAX_VUS = 200;

export function vuBucketLabel(activeVus) {
  const upper = Math.min(
    Math.max(Math.ceil(activeVus / STRESS_VU_BUCKET_SIZE), 1) * STRESS_VU_BUCKET_SIZE,
    STRESS_MAX_VUS,
  );
  const pad = (value) => String(value).padStart(3, '0');
  return `${pad(upper - STRESS_VU_BUCKET_SIZE + 1)}-${pad(upper)}`;
}

function buildStressThresholds() {
  const thresholds = {
    // Expected to fail once the API is pushed past its limit: that crossing is the finding.
    http_req_failed: [`rate<${BREAKING_ERROR_RATE}`],
    http_req_duration: ['p(95)<2000'],
  };
  // Declaring a threshold per tag makes k6 report each sub-metric in the summary.
  for (const stage of ['stage_1', 'stage_2', 'stage_3']) {
    thresholds[`http_req_failed{stage:${stage}}`] = [`rate<${BREAKING_ERROR_RATE}`];
    thresholds[`http_req_duration{stage:${stage}}`] = ['p(95)<2000'];
  }
  for (let upper = STRESS_VU_BUCKET_SIZE; upper <= STRESS_MAX_VUS; upper += STRESS_VU_BUCKET_SIZE) {
    thresholds[`http_req_failed{vus:${vuBucketLabel(upper)}}`] = [`rate<${BREAKING_ERROR_RATE}`];
  }
  return thresholds;
}

export const STRESS_THRESHOLDS = buildStressThresholds();

/**
 * Every step must meet the same SLO as an isolated request, and the whole journey may take
 * at most the sum of its steps. Think time is excluded: it is the user's time, not the API's.
 */
function buildJourneyThresholds() {
  const thresholds = {
    journey_duration: [`p(95)<${SLO.p95Ms * JOURNEY_STEPS.length}`],
    journey_completed: ['rate>0.99'],
    http_req_failed: [`rate<${SLO.maxErrorRate}`, ABORT_WHEN_MOSTLY_FAILING],
    checks: ['rate>0.99'],
  };
  for (const step of JOURNEY_STEPS) {
    thresholds[`http_req_duration{name:${step}}`] = [`p(95)<${SLO.p95Ms}`];
  }
  return thresholds;
}

export const JOURNEY_THRESHOLDS = buildJourneyThresholds();
