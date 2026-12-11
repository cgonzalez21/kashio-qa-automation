import Ajv, { type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SCHEMAS_DIRECTORY = path.join(__dirname, 'schemas');
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

const compiledSchemas = new Map<string, ValidateFunction>();

function getValidator(schemaName: string): ValidateFunction {
  const cached = compiledSchemas.get(schemaName);
  if (cached) return cached;

  const schemaPath = path.join(SCHEMAS_DIRECTORY, `${schemaName}.schema.json`);
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Schema "${schemaName}" does not exist in ${SCHEMAS_DIRECTORY}`);
  }
  const validator = ajv.compile(JSON.parse(fs.readFileSync(schemaPath, 'utf8')));
  compiledSchemas.set(schemaName, validator);
  return validator;
}

/** Returns the list of contract errors; empty when the data matches the schema. */
export function findSchemaErrors(schemaName: string, data: unknown): string[] {
  const validator = getValidator(schemaName);
  if (validator(data)) return [];
  return (validator.errors ?? []).map(
    (error) => `${error.instancePath || '(root)'} ${error.message ?? 'does not match the schema'}`,
  );
}
