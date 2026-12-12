import type { ApiResponse, HttpClient } from '../../Utilities/httpClient';

/**
 * Base API Object: encapsulates the CRUD operations of a REST resource.
 * Each concrete resource extends it and only adds its own endpoints.
 */
export abstract class BaseApi<TResource> {
  protected constructor(
    protected readonly httpClient: HttpClient,
    protected readonly resourcePath: string,
  ) {}

  list(queryParams?: Record<string, string | number>): Promise<ApiResponse<TResource[]>> {
    return this.httpClient.send('GET', this.resourcePath, { queryParams });
  }

  /** Requests the list without following redirects, to inspect how the server redirects. */
  listWithoutFollowingRedirects(): Promise<ApiResponse<unknown>> {
    return this.httpClient.send('GET', this.resourcePath, { maxRedirects: 0 });
  }

  getById(id: number | string): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('GET', `${this.resourcePath}/${id}`);
  }

  create(payload: unknown): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('POST', this.resourcePath, { body: payload });
  }

  /** Sends the body exactly as given, to exercise malformed-payload handling. */
  createFromRawBody(rawBody: string): Promise<ApiResponse<unknown>> {
    return this.httpClient.send('POST', this.resourcePath, {
      body: rawBody,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  replace(id: number | string, payload: unknown): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('PUT', `${this.resourcePath}/${id}`, { body: payload });
  }

  update(id: number | string, payload: unknown): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('PATCH', `${this.resourcePath}/${id}`, { body: payload });
  }

  delete(id: number | string): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('DELETE', `${this.resourcePath}/${id}`);
  }
}
