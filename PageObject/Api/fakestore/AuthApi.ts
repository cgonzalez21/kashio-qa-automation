import type { ApiResponse, HttpClient } from '../../../Utilities/httpClient';

export interface LoginResponse {
  token: string;
}

export class AuthApi {
  constructor(private readonly httpClient: HttpClient) {}

  login(username: string, password: string): Promise<ApiResponse<LoginResponse>> {
    return this.httpClient.send('POST', '/auth/login', { body: { username, password } });
  }
}
