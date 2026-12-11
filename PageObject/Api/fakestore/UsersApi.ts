import type { HttpClient } from '../../../Utilities/httpClient';
import { BaseApi } from '../BaseApi';

export interface StoreUser {
  id: number;
  email: string;
  username: string;
  password: string;
  name: { firstname: string; lastname: string };
  phone: string;
  address: {
    city: string;
    street: string;
    number: number;
    zipcode: string;
    geolocation: { lat: string; long: string };
  };
}

export class UsersApi extends BaseApi<StoreUser> {
  constructor(httpClient: HttpClient) {
    super(httpClient, '/users');
  }
}
