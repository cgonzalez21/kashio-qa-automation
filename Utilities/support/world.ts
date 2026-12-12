import { World, setWorldConstructor, type IWorldOptions } from '@cucumber/cucumber';
import type { APIRequestContext } from 'playwright';
import type { BaseApi } from '../../PageObject/Api/BaseApi';
import { AuthApi } from '../../PageObject/Api/fakestore/AuthApi';
import { CartsApi } from '../../PageObject/Api/fakestore/CartsApi';
import { ProductsApi } from '../../PageObject/Api/fakestore/ProductsApi';
import { UsersApi } from '../../PageObject/Api/fakestore/UsersApi';
import { GoRestUsersApi } from '../../PageObject/Api/gorest/GoRestUsersApi';
import { config } from '../config';
import { HttpClient, type ApiResponse } from '../httpClient';

/** Key under which steps store the last payload they sent, to compare it with the response. */
export const SENT_PAYLOAD_KEY = 'payload';

export type FakeStoreResource = 'products' | 'carts' | 'users';
export type GoRestCredentials = 'valid' | 'missing' | 'invalid' | 'tampered' | 'basic-scheme' | 'schemeless';

interface FakeStoreApis {
  products: ProductsApi;
  carts: CartsApi;
  users: UsersApi;
  auth: AuthApi;
}

/**
 * Cucumber context: lives for one scenario and shares the last response,
 * dynamic data (created ids) and the API Objects between steps.
 */
export class ApiWorld extends World {
  requestContext!: APIRequestContext;
  fakeStore!: FakeStoreApis;
  /** Ids of GoRest users created by the scenario, deleted in the After hook. */
  readonly goRestUserIdsToCleanUp: number[] = [];

  private lastResponse?: ApiResponse;
  private readonly scenarioData = new Map<string, unknown>();

  constructor(options: IWorldOptions) {
    super(options);
  }

  /** Called from the Before hook, once the HTTP context exists. */
  initializeApis(requestContext: APIRequestContext): void {
    this.requestContext = requestContext;
    const fakeStoreClient = this.buildHttpClient(config.fakeStoreBaseUrl);
    this.fakeStore = {
      products: new ProductsApi(fakeStoreClient),
      carts: new CartsApi(fakeStoreClient),
      users: new UsersApi(fakeStoreClient),
      auth: new AuthApi(fakeStoreClient),
    };
  }

  /** The API Object of a resource named in a step; steps only need its shared CRUD operations. */
  fakeStoreResource(resource: FakeStoreResource): BaseApi<unknown> {
    return this.fakeStore[resource];
  }

  /** Stores the payload a step is about to send, so a later step can compare it with the response. */
  rememberSentPayload<TPayload>(payload: TPayload): TPayload {
    this.remember(SENT_PAYLOAD_KEY, payload);
    return payload;
  }

  /** Adds a note to the scenario in the HTML report. */
  note(message: string): void {
    this.attach(message, 'text/plain');
  }

  /** Built on demand so only GoRest scenarios require the token. */
  goRestUsers(credentials: GoRestCredentials = 'valid', baseUrl = config.goRestBaseUrl): GoRestUsersApi {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const authorization = this.buildGoRestAuthorization(credentials);
    if (authorization) headers.Authorization = authorization;
    return new GoRestUsersApi(this.buildHttpClient(baseUrl, headers));
  }

  private buildHttpClient(baseUrl: string, defaultHeaders?: Record<string, string>): HttpClient {
    return new HttpClient(
      this.requestContext,
      { baseUrl, defaultHeaders, timeoutMs: config.requestTimeoutMs, retries: config.requestRetries },
      this.logToReport,
    );
  }

  private buildGoRestAuthorization(credentials: GoRestCredentials): string | undefined {
    switch (credentials) {
      case 'valid':
        return `Bearer ${config.goRestToken}`;
      case 'invalid':
        return 'Bearer invalid-token';
      case 'tampered':
        return `Bearer ${config.goRestToken}x`;
      case 'basic-scheme':
        return `Basic ${config.goRestToken}`;
      case 'schemeless':
        return config.goRestToken;
      case 'missing':
        return undefined;
    }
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

  private readonly logToReport = (message: string): void => {
    this.attach(message, 'text/plain');
  };
}

setWorldConstructor(ApiWorld);
