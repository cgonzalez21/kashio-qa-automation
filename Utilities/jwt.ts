export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
}

function decodeSegment(segment: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as Record<string, unknown>;
}

/** Decodes a JWT without verifying its signature: enough to inspect which claims it carries. */
export function decodeJwt(token: string): DecodedJwt {
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new Error(`A JWT has 3 segments but this token has ${segments.length}`);
  }
  return { header: decodeSegment(segments[0]), payload: decodeSegment(segments[1]) };
}
