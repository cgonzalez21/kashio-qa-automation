import * as dotenv from 'dotenv';

dotenv.config({ quiet: true });

export type EnvironmentName = 'dev' | 'qa' | 'staging' | 'prod';

interface EnvironmentUrls {
  fakeStoreBaseUrl: string;
  goRestBaseUrl: string;
}

// Both APIs are public and expose a single environment, so the URLs are identical.
// In a real project each environment would point to its own host.
const ENVIRONMENTS: Record<EnvironmentName, EnvironmentUrls> = {
  dev: { fakeStoreBaseUrl: 'https://fakestoreapi.com', goRestBaseUrl: 'https://gorest.co.in/public/v2' },
  qa: { fakeStoreBaseUrl: 'https://fakestoreapi.com', goRestBaseUrl: 'https://gorest.co.in/public/v2' },
  staging: { fakeStoreBaseUrl: 'https://fakestoreapi.com', goRestBaseUrl: 'https://gorest.co.in/public/v2' },
  prod: { fakeStoreBaseUrl: 'https://fakestoreapi.com', goRestBaseUrl: 'https://gorest.co.in/public/v2' },
};

function resolveEnvironmentName(): EnvironmentName {
  const requested = (process.env.TEST_ENV ?? 'qa').toLowerCase();
  if (!(requested in ENVIRONMENTS)) {
    throw new Error(
      `TEST_ENV="${requested}" is not valid. Use one of: ${Object.keys(ENVIRONMENTS).join(', ')}`,
    );
  }
  return requested as EnvironmentName;
}

function readNonNegativeInteger(variableName: string, defaultValue: number): number {
  const rawValue = process.env[variableName];
  if (rawValue === undefined || rawValue === '') return defaultValue;
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${variableName}="${rawValue}" must be an integer greater than or equal to 0`);
  }
  return parsed;
}

const environmentName = resolveEnvironmentName();
const environmentUrls = ENVIRONMENTS[environmentName];

export const config = {
  environmentName,
  fakeStoreBaseUrl: process.env.FAKESTORE_BASE_URL ?? environmentUrls.fakeStoreBaseUrl,
  goRestBaseUrl: process.env.GOREST_BASE_URL ?? environmentUrls.goRestBaseUrl,
  requestTimeoutMs: readNonNegativeInteger('REQUEST_TIMEOUT_MS', 15_000),
  requestRetries: readNonNegativeInteger('REQUEST_RETRIES', 2),
  /** Read lazily so that only GoRest scenarios require the token. */
  get goRestToken(): string {
    const token = process.env.GOREST_TOKEN;
    if (!token) {
      throw new Error('GOREST_TOKEN is missing. Set it in the .env file or as a CI secret.');
    }
    return token;
  },
};
