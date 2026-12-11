const MASK = '******';
const SENSITIVE_HEADERS = new Set(['authorization', 'cookie', 'set-cookie']);
const SENSITIVE_BODY_KEYS = new Set(['password', 'token', 'access_token']);

export interface HttpLogEntry {
  method: string;
  url: string;
  requestHeaders: Record<string, string>;
  requestBody?: unknown;
  status: number;
  responseHeaders: Record<string, string>;
  responseBody: unknown;
  durationMs: number;
  attempt: number;
}

export function maskHeaders(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      SENSITIVE_HEADERS.has(name.toLowerCase()) ? maskHeaderValue(value) : value,
    ]),
  );
}

function maskHeaderValue(value: string): string {
  // Keeps the scheme ("Bearer") so the log stays useful for debugging.
  const [scheme, credential] = value.split(' ');
  return credential ? `${scheme} ${MASK}` : MASK;
}

export function maskBody(body: unknown): unknown {
  if (Array.isArray(body)) return body.map(maskBody);
  if (body !== null && typeof body === 'object') {
    return Object.fromEntries(
      Object.entries(body).map(([key, value]) => [
        key,
        SENSITIVE_BODY_KEYS.has(key.toLowerCase()) ? MASK : maskBody(value),
      ]),
    );
  }
  return body;
}

function formatBody(body: unknown): string {
  if (body === undefined) return '(no body)';
  if (body === '') return '(empty body)';
  return typeof body === 'string' ? body : JSON.stringify(maskBody(body), null, 2);
}

/** Human-readable text of an HTTP exchange, with sensitive data masked. */
export function formatHttpLog(entry: HttpLogEntry): string {
  const attemptNote = entry.attempt > 1 ? ` (attempt ${entry.attempt})` : '';
  return [
    `REQUEST${attemptNote}`,
    `${entry.method} ${entry.url}`,
    `Headers: ${JSON.stringify(maskHeaders(entry.requestHeaders), null, 2)}`,
    `Body: ${formatBody(entry.requestBody)}`,
    '',
    `RESPONSE (${entry.durationMs} ms)`,
    `Status: ${entry.status}`,
    `Headers: ${JSON.stringify(maskHeaders(entry.responseHeaders), null, 2)}`,
    `Body: ${formatBody(entry.responseBody)}`,
  ].join('\n');
}
