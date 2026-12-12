// Load test: GET /products on FakeStoreAPI under normal, expected traffic.
// Goal: confirm response times and error rate stay within the SLO at 50 concurrent users.
import { check, sleep } from 'k6';
import http from 'k6/http';
import {
  COMMON_HEADERS,
  FAKESTORE_BASE_URL,
  LOAD_STAGES,
  LOAD_START_VUS,
  LOAD_THRESHOLDS,
  SLO,
  THINK_TIME_SECONDS,
  USER_AGENT,
} from '../config/thresholds.js';
import { abortIfChallenged, logFirstUnexpectedResponse, safeJson, summaryWriter } from '../utils/helpers.js';

export const options = {
  scenarios: {
    load: {
      executor: 'ramping-vus',
      startVUs: LOAD_START_VUS,
      stages: LOAD_STAGES,
      gracefulRampDown: '5s',
    },
  },
  userAgent: USER_AGENT,
  thresholds: LOAD_THRESHOLDS,
};

export default function () {
  // The think time runs in "finally" so a failing iteration can never turn into a tight loop.
  try {
    const response = http.get(`${FAKESTORE_BASE_URL}/products`, {
      headers: COMMON_HEADERS,
      tags: { name: 'list_products' },
    });
    abortIfChallenged(response);
    logFirstUnexpectedResponse(response, [200]);

    check(response, {
      'status is 200': (res) => res.status === 200,
      'body is a non-empty list': (res) => {
        const products = safeJson(res);
        return Array.isArray(products) && products.length > 0;
      },
      [`response time is under ${SLO.p95Ms} ms`]: (res) => res.timings.duration < SLO.p95Ms,
    });
  } finally {
    sleep(THINK_TIME_SECONDS);
  }
}

export const handleSummary = summaryWriter('load-test-products');
