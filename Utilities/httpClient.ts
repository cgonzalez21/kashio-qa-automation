import type { APIRequestContext } from 'playwright';
import { config } from './config';
import { formatHttpLog } from './logger';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  /** Object sent as JSON, or a string to send the body as-is (negative cases). */
  body?: unknown;
  headers?: Record<string, string>;
  queryParams?: Record<string, string | number>;
  /** Set to 0 to inspect a redirect response instead of following it. */
  maxRedirects?: number;
}

export interface ApiResponse<TBody = unknown> {
  status: number;
  headers: Record<string, string>;
  /** Parsed JSON when the response is valid JSON; otherwise the original text. */
  body: TBody;
  rawBody: string;
  durationMs: number;
}

export type LogSink = (message: string) => void | Promise<void>;

const IDEMPOTENT_METHODS: ReadonlySet<HttpMethod> = new Set(['GET', 'PUT', 'DELETE']);
const RETRY_BACKOFF_MS = 500;

/**
 * Single HTTP client of the project: wraps Playwright's APIRequestContext,
 * logs every request/response and retries only network failures on idempotent methods.
 */
export class HttpClient {
  constructor(
    private readonly requestContext: APIRequestContext,
    private readonly baseUrl: string,
    private readonly logSink: LogSink,
    private readonly defaultHeaders: Record<string, string> = {},
  ) {}

  async send<TBody = unknown>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<TBody>> {
    const url = `${this.baseUrl}${path}`;
    const headers = { ...this.defaultHeaders, ...options.headers };
    const maxAttempts = IDEMPOTENT_METHODS.has(method) ? config.requestRetries + 1 : 1;

    for (let attempt = 1; ; attempt++) {
      const startedAt = Date.now();
      try {
        const response = await this.requestContext.fetch(url, {
          method,
          headers,
          // A string body is sent as raw bytes so Playwright does not re-serialize it.
          data: typeof options.body === 'string' ? Buffer.from(options.body) : options.body,
          params: options.queryParams,
          failOnStatusCode: false,
          maxRedirects: options.maxRedirects,
          timeout: config.requestTimeoutMs,
        });
        const rawBody = await response.text();
        const apiResponse: ApiResponse<TBody> = {
          status: response.status(),
          headers: response.headers(),
          body: parseBody(rawBody) as TBody,
          rawBody,
          durationMs: Date.now() - startedAt,
        };
        await this.logSink(
          formatHttpLog({
            method,
            url,
            requestHeaders: headers,
            requestBody: options.body,
            status: apiResponse.status,
            responseHeaders: apiResponse.headers,
            responseBody: apiResponse.body,
            durationMs: apiResponse.durationMs,
            attempt,
          }),
        );
        return apiResponse;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        await this.logSink(
          `REQUEST (attempt ${attempt} of ${maxAttempts})\n${method} ${url}\n\nNETWORK ERROR after ${Date.now() - startedAt} ms\n${reason}`,
        );
        if (attempt >= maxAttempts) {
          throw new Error(`${method} ${url} failed after ${attempt} attempt(s): ${reason}`);
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_BACKOFF_MS * attempt));
      }
    }
  }
}

function parseBody(rawBody: string): unknown {
  try {
    return JSON.parse(rawBody);
  } catch {
    return rawBody;
  }
}
