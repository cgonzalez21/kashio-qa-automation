import type { HttpClient } from '../../../Utilities/httpClient';
import { BaseApi } from '../BaseApi';

export interface GoRestUser {
  id: number;
  name: string;
  email: string;
  gender: 'male' | 'female';
  status: 'active' | 'inactive';
}

/**
 * Payload sent to create a user. Gender and status are plain strings on purpose:
 * negative scenarios must be able to send values the API rejects.
 */
export interface GoRestUserPayload {
  name: string;
  email: string;
  gender: string;
  status: string;
}

export class GoRestUsersApi extends BaseApi<GoRestUser> {
  constructor(httpClient: HttpClient) {
    super(httpClient, '/users');
  }
}
