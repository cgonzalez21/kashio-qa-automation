import type { ApiResponse, HttpClient } from '../../Utilities/httpClient';

export abstract class BaseApi<TResource> {
  protected constructor(
    protected readonly httpClient: HttpClient,
    protected readonly resourcePath: string,
  ) {}

  list(queryParams?: Record<string, string | number>): Promise<ApiResponse<TResource[]>> {
    return this.httpClient.send('GET', this.resourcePath, { queryParams });
  }

  listWithoutFollowingRedirects(): Promise<ApiResponse<unknown>> {
    return this.httpClient.send('GET', this.resourcePath, { maxRedirects: 0 });
  }

  getById(id: number | string): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('GET', `${this.resourcePath}/${id}`);
  }

  create(payload: unknown): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('POST', this.resourcePath, { body: payload });
  }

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
