import type { DataTable } from '@cucumber/cucumber';
import { setByPath } from './objectPath';

const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;
const QUOTED_PATTERN = /^"(.*)"$/;

/**
 * Converts a feature cell into its JSON type: numbers and booleans are inferred,
 * and a value wrapped in double quotes is kept as a string (e.g. "15001").
 */
function toJsonValue(cell: string): unknown {
  const quoted = QUOTED_PATTERN.exec(cell);
  if (quoted) return quoted[1];
  if (NUMBER_PATTERN.test(cell)) return Number(cell);
  if (cell === 'true' || cell === 'false') return cell === 'true';
  return cell;
}

/**
 * Builds a request payload from a two-column table of "field path | value" rows.
 * Paths support nesting and arrays: "name.firstname", "products[0].quantity".
 */
export function buildPayload(table: DataTable): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const [path, cell] of table.raw()) {
    setByPath(payload, path, toJsonValue(cell));
  }
  return payload;
}
