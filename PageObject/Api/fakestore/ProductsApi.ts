import type { ApiResponse, HttpClient } from '../../../Utilities/httpClient';
import { BaseApi } from '../BaseApi';

export interface Product {
  id: number;
  title: string;
  price: number;
  description: string;
  category: string;
  image: string;
  rating?: { rate: number; count: number };
}

export class ProductsApi extends BaseApi<Product> {
  constructor(httpClient: HttpClient) {
    super(httpClient, '/products');
  }

  listCategories(): Promise<ApiResponse<string[]>> {
    return this.httpClient.send('GET', `${this.resourcePath}/categories`);
  }

  listByCategory(category: string): Promise<ApiResponse<Product[]>> {
    return this.httpClient.send('GET', `${this.resourcePath}/category/${encodeURIComponent(category)}`);
  }
}
