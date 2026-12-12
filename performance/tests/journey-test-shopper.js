// End-to-end journey test: a shopper logs in, browses the catalogue, opens a product,
// adds it to a cart and reviews the cart on FakeStoreAPI.
// Goal: measure how long the complete flow takes for one user and which step is slowest.
import { check, sleep } from 'k6';
import http from 'k6/http';
import { Rate, Trend } from 'k6/metrics';
import {
  COMMON_HEADERS,
  FAKESTORE_BASE_URL,
  JOURNEY_STAGES,
  JOURNEY_STEPS,
  JOURNEY_START_VUS,
  JOURNEY_THRESHOLDS,
  THINK_TIME_SECONDS,
  USER_AGENT,
} from '../config/thresholds.js';
import {
  abortIfChallenged,
  jsonHeaders,
  logFirstUnexpectedResponse,
  safeJson,
  summaryWriter,
} from '../utils/helpers.js';

// Public demo credentials documented by FakeStoreAPI.
const SHOPPER = { username: 'mor_2314', password: '83r5^_' };
const EXISTING_CART_ID = 1;

// Sum of the response times of every step, without think time (second argument: time metric).
const journeyDuration = new Trend('journey_duration', true);
const journeyCompleted = new Rate('journey_completed');

export const options = {
  scenarios: {
    journey: {
      executor: 'ramping-vus',
      startVUs: JOURNEY_START_VUS,
      stages: JOURNEY_STAGES,
      gracefulRampDown: '10s',
    },
  },
  userAgent: USER_AGENT,
  thresholds: JOURNEY_THRESHOLDS,
};

/**
 * Runs one step and returns its response, or undefined when the step failed: a shopper
 * cannot continue after a failed step, so the journey stops there.
 */
function step(name, expectedStatus, send, validate) {
  const response = send({ tags: { name } });
  abortIfChallenged(response);
  logFirstUnexpectedResponse(response, [expectedStatus]);
  const passed = check(response, {
    [`${name}: status is ${expectedStatus}`]: (res) => res.status === expectedStatus,
    [`${name}: body is valid`]: (res) => Boolean(validate(safeJson(res) || {})),
  });
  return passed ? response : undefined;
}

function runJourney() {
  let total = 0;
  const run = (name, expectedStatus, send, validate) => {
    const response = step(name, expectedStatus, send, validate);
    if (!response) return undefined;
    total += response.timings.duration;
    sleep(THINK_TIME_SECONDS);
    return safeJson(response);
  };

  const session = run(
    'login',
    201,
    (params) =>
      http.post(`${FAKESTORE_BASE_URL}/auth/login`, JSON.stringify(SHOPPER), { ...params, headers: jsonHeaders() }),
    (body) => typeof body.token === 'string' && body.token.length > 0,
  );
  if (!session) return undefined;

  const products = run(
    'list_products',
    200,
    (params) => http.get(`${FAKESTORE_BASE_URL}/products`, { ...params, headers: COMMON_HEADERS }),
    (body) => Array.isArray(body) && body.length > 0,
  );
  if (!products) return undefined;

  const chosen = products[Math.floor(Math.random() * products.length)];
  const product = run(
    'view_product',
    200,
    (params) => http.get(`${FAKESTORE_BASE_URL}/products/${chosen.id}`, { ...params, headers: COMMON_HEADERS }),
    (body) => body.id === chosen.id,
  );
  if (!product) return undefined;

  const cartPayload = JSON.stringify({ userId: 1, products: [{ id: product.id }] });
  const cart = run(
    'add_to_cart',
    201,
    (params) =>
      http.post(`${FAKESTORE_BASE_URL}/carts`, cartPayload, { ...params, headers: jsonHeaders(session.token) }),
    (body) => body.id > 0,
  );
  if (!cart) return undefined;

  // FakeStoreAPI does not persist new carts, so the review step reads a cart that exists.
  const review = run(
    'view_cart',
    200,
    (params) =>
      http.get(`${FAKESTORE_BASE_URL}/carts/${EXISTING_CART_ID}`, { ...params, headers: jsonHeaders(session.token) }),
    (body) => body.id === EXISTING_CART_ID && Array.isArray(body.products),
  );
  if (!review) return undefined;

  return total;
}

export default function () {
  const total = runJourney();
  journeyCompleted.add(total !== undefined);
  if (total === undefined) {
    // A broken journey still pauses, so failures can never turn into a tight loop.
    sleep(THINK_TIME_SECONDS);
    return;
  }
  journeyDuration.add(total);
}

// The step order travels with the results, so the report does not keep its own copy of it.
export const handleSummary = summaryWriter('journey-test-shopper', { journeySteps: JOURNEY_STEPS });
