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

  getById(id: number | string): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('GET', `${this.resourcePath}/${id}`);
  }

  create(payload: unknown): Promise<ApiResponse<TResource>> {
    return this.httpClient.send('POST', this.resourcePath, { body: payload });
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
