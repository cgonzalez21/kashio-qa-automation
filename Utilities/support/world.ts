import { World, setWorldConstructor, type IWorldOptions } from '@cucumber/cucumber';
import type { APIRequestContext } from 'playwright';
import { ProductsApi } from '../../PageObject/Api/fakestore/ProductsApi';
import { config } from '../config';
import { HttpClient, type ApiResponse } from '../httpClient';

/**
 * Cucumber context: lives for one scenario and shares the last response,
 * dynamic data (created ids) and the API Objects between steps.
 */
export class ApiWorld extends World {
  requestContext!: APIRequestContext;
  products!: ProductsApi;

  private lastResponse?: ApiResponse;
  private readonly scenarioData = new Map<string, unknown>();

  constructor(options: IWorldOptions) {
    super(options);
  }

  /** Called from the Before hook, once the HTTP context exists. */
  initializeApis(requestContext: APIRequestContext): void {
    this.requestContext = requestContext;
    const logToReport = (message: string) => this.attach(message, 'text/plain');

    const fakeStoreClient = new HttpClient(requestContext, config.fakeStoreBaseUrl, logToReport);
    this.products = new ProductsApi(fakeStoreClient);
  }

  set response(response: ApiResponse) {
    this.lastResponse = response;
  }

  get response(): ApiResponse {
    if (!this.lastResponse) {
      throw new Error('There is no response yet: run a step that calls the API first.');
    }
    return this.lastResponse;
  }

  remember(key: string, value: unknown): void {
    this.scenarioData.set(key, value);
  }

  recall<TValue>(key: string): TValue {
    if (!this.scenarioData.has(key)) {
      throw new Error(`No data was stored as "${key}" in this scenario.`);
    }
    return this.scenarioData.get(key) as TValue;
  }
}

setWorldConstructor(ApiWorld);
