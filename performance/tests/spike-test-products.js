// Spike test: GET /products on FakeStoreAPI with a sudden jump from 10 to 100 users.
// Goal: confirm the API absorbs the peak and returns to baseline response times afterwards.
import { check, sleep } from 'k6';
import http from 'k6/http';
import {
  FAKESTORE_BASE_URL,
  SPIKE_STAGES,
  SPIKE_START_VUS,
  SPIKE_THRESHOLDS,
  THINK_TIME_SECONDS,
} from '../config/thresholds.js';
import { currentPhase, summaryWriter } from '../utils/helpers.js';

const SPIKE_PHASES = [
  { name: 'baseline', endsAtSeconds: 30 },
  { name: 'spike', endsAtSeconds: 65 },
  { name: 'recovery', endsAtSeconds: 120 },
];

export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-vus',
      startVUs: SPIKE_START_VUS,
      stages: SPIKE_STAGES,
      gracefulRampDown: '5s',
    },
  },
  thresholds: SPIKE_THRESHOLDS,
};

export default function () {
  const response = http.get(`${FAKESTORE_BASE_URL}/products`, {
    tags: { name: 'list_products', phase: currentPhase(SPIKE_PHASES) },
  });

  check(response, {
    'status is 200': (res) => res.status === 200,
    'body is a non-empty list': (res) => {
      const products = res.json();
      return Array.isArray(products) && products.length > 0;
    },
  });

  sleep(THINK_TIME_SECONDS);
}

export const handleSummary = summaryWriter('spike-test-products');
