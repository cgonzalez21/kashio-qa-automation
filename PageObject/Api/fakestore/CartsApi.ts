import type { ApiResponse, HttpClient } from '../../../Utilities/httpClient';
import { BaseApi } from '../BaseApi';

export interface Cart {
  id: number;
  userId: number;
  date: string;
  products: Array<{ productId: number; quantity: number }>;
}

export class CartsApi extends BaseApi<Cart> {
  constructor(httpClient: HttpClient) {
    super(httpClient, '/carts');
  }

  listByUser(userId: number | string): Promise<ApiResponse<Cart[]>> {
    return this.httpClient.send('GET', `${this.resourcePath}/user/${userId}`);
  }

  listByDateRange(startDate: string, endDate: string): Promise<ApiResponse<Cart[]>> {
    return this.list({ startdate: startDate, enddate: endDate });
  }
}
