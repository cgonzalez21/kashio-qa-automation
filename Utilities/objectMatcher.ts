/**
 * Compares only the fields present in `expected` against `actual`, recursively.
 * Returns one message per mismatch; empty when `actual` contains `expected`.
 */
export function findSubsetMismatches(expected: unknown, actual: unknown, path = ''): string[] {
  if (expected !== null && typeof expected === 'object') {
    if (actual === null || typeof actual !== 'object') {
      return [`${path || '(root)'}: expected ${JSON.stringify(expected)} but received ${JSON.stringify(actual)}`];
    }
    return Object.entries(expected).flatMap(([key, expectedValue]) => {
      const childPath = Array.isArray(expected) ? `${path}[${key}]` : path ? `${path}.${key}` : key;
      return findSubsetMismatches(expectedValue, (actual as Record<string, unknown>)[key], childPath);
    });
  }
  return expected === actual
    ? []
    : [`${path}: expected ${JSON.stringify(expected)} but received ${JSON.stringify(actual)}`];
}
