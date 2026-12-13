import type { DataTable } from '@cucumber/cucumber';
import { setByPath } from './objectPath';

const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;
const QUOTED_PATTERN = /^"(.*)"$/;

// Numbers and booleans are inferred; quote a value to keep it a string ("15001").
function toJsonValue(cell: string): unknown {
  const quoted = QUOTED_PATTERN.exec(cell);
  if (quoted) return quoted[1];
  if (NUMBER_PATTERN.test(cell)) return Number(cell);
  if (cell === 'true' || cell === 'false') return cell === 'true';
  return cell;
}

// Rows are "field path | value"; paths support nesting and arrays ("products[0].quantity").
export function buildPayload(table: DataTable): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const [path, cell] of table.raw()) {
    setByPath(payload, path, toJsonValue(cell));
  }
  return payload;
}
