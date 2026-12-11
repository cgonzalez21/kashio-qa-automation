import type { HttpClient } from '../../../Utilities/httpClient';
import { BaseApi } from '../BaseApi';

export interface GoRestUser {
  id: number;
  name: string;
  email: string;
  gender: 'male' | 'female';
  status: 'active' | 'inactive';
}

export type NewGoRestUser = Omit<GoRestUser, 'id'>;

export class GoRestUsersApi extends BaseApi<GoRestUser> {
  constructor(httpClient: HttpClient) {
    super(httpClient, '/users');
  }
}
