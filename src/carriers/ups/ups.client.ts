import axios, { AxiosInstance } from 'axios';
import { TokenManager } from '../../auth/token-manager';
import { UpsRateRequest, UpsRateResponse } from './ups.types';
import {
  CarrierNetworkError,
  CarrierRateLimitError,
  CarrierError,
} from '../../errors/carrier-errors';

export class UpsClient {
  private readonly http: AxiosInstance;

  constructor(
    private readonly tokenManager: TokenManager,
    baseUrl: string,
  ) {
    this.http = axios.create({
      baseURL: baseUrl,
      timeout: 10_000,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async getRates(request: UpsRateRequest, version = 'v2403'): Promise<UpsRateResponse> {
    const token = await this.tokenManager.getToken();

    try {
      const response = await this.http.post<UpsRateResponse>(
        `/rating/${version}/Rate`,
        request,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      return response.data;
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;

        if (!err.response) {
          throw new CarrierNetworkError('UPS', `Request timed out or failed: ${err.message}`);
        }

        if (status === 429) {
          throw new CarrierRateLimitError('UPS');
        }

        const errors = err.response.data?.response?.errors ?? [];
        const detail = errors.map((e: { code: string; message: string }) => `[${e.code}] ${e.message}`).join(', ');

        throw new CarrierError('UPS', `HTTP_${status}`, `UPS API error (${status}): ${detail || err.message}`);
      }

      throw err;
    }
  }
}
