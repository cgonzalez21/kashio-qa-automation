import * as dotenv from 'dotenv';
import * as fs from 'node:fs';
import * as path from 'node:path';

dotenv.config({ quiet: true });

interface EnvironmentSettings {
  fakeStoreBaseUrl: string;
  goRestBaseUrl: string;
  requestTimeoutMs: number;
  requestRetries: number;
  /** Cucumber tag expression always applied in this environment (read by cucumber.js). */
  tagFilter: string;
}

// One JSON file per environment (dev, qa, staging, prod). Supporting a new environment means
// adding a file here, with no code changes. Both public APIs expose a single host, so the
// URLs match today; what differs is how strict and how safe each environment must be:
// - dev: short timeout and one retry, for fast feedback while developing.
// - qa and staging: full regression with the standard timeout and retries.
// - prod: read-only. Its tagFilter excludes every scenario tagged @write, so a run can
//   never create, change or delete production data, whatever tags are requested.
const ENVIRONMENTS_DIRECTORY = path.join(__dirname, 'environments');
const DEFAULT_ENVIRONMENT = 'qa';
const REQUIRED_SETTINGS: ReadonlyArray<keyof EnvironmentSettings> = [
  'fakeStoreBaseUrl',
  'goRestBaseUrl',
  'requestTimeoutMs',
  'requestRetries',
];

function loadEnvironmentSettings(environmentName: string): EnvironmentSettings {
  const settingsPath = path.join(ENVIRONMENTS_DIRECTORY, `${environmentName}.json`);
  if (!fs.existsSync(settingsPath)) {
    const available = fs
      .readdirSync(ENVIRONMENTS_DIRECTORY)
      .map((fileName) => path.basename(fileName, '.json'))
      .join(', ');
    throw new Error(`TEST_ENV="${environmentName}" is not valid. Use one of: ${available}`);
  }
  const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as Partial<EnvironmentSettings>;
  // Fails at start-up with the name of the missing key, instead of later with "undefined/products".
  const missingKeys = REQUIRED_SETTINGS.filter((key) => settings[key] === undefined || settings[key] === '');
  if (missingKeys.length > 0) {
    throw new Error(`${settingsPath} is missing: ${missingKeys.join(', ')}`);
  }
  return settings as EnvironmentSettings;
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

const environmentName = (process.env.TEST_ENV ?? DEFAULT_ENVIRONMENT).toLowerCase();
const settings = loadEnvironmentSettings(environmentName);

// Precedence: environment variable > environment file. Secrets never live in the files.
export const config = {
  environmentName,
  fakeStoreBaseUrl: process.env.FAKESTORE_BASE_URL ?? settings.fakeStoreBaseUrl,
  goRestBaseUrl: process.env.GOREST_BASE_URL ?? settings.goRestBaseUrl,
  requestTimeoutMs: readNonNegativeInteger('REQUEST_TIMEOUT_MS', settings.requestTimeoutMs),
  requestRetries: readNonNegativeInteger('REQUEST_RETRIES', settings.requestRetries),
  /** Read lazily so that only GoRest scenarios require the token. */
  get goRestToken(): string {
    const token = process.env.GOREST_TOKEN;
    if (!token) {
      throw new Error('GOREST_TOKEN is missing. Set it in the .env file or as a CI secret.');
    }
    return token;
  },
};
