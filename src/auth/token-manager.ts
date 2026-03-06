import axios from 'axios';
import { CarrierAuthError } from '../errors/carrier-errors';

interface TokenCache {
  accessToken: string;
  expiresAt: number; // Unix timestamp in ms
}

export class TokenManager {
  private cache: TokenCache | null = null;

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly authUrl: string,
  ) {}

  async getToken(): Promise<string> {
    // Reuse cached token if it's still valid (with 30s buffer to avoid edge-case expiry)
    if (this.cache && Date.now() < this.cache.expiresAt - 30_000) {
      return this.cache.accessToken;
    }

    return this.fetchNewToken();
  }

  private async fetchNewToken(): Promise<string> {
    try {
      const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

      const response = await axios.post<{ access_token: string; expires_in: number }>(
        this.authUrl,
        new URLSearchParams({ grant_type: 'client_credentials' }),
        {
          headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );

      const { access_token, expires_in } = response.data;

      this.cache = {
        accessToken: access_token,
        // expires_in is in seconds
        expiresAt: Date.now() + expires_in * 1000,
      };

      return this.cache.accessToken;
    } catch (err) {
      if (axios.isAxiosError(err)) {
        throw new CarrierAuthError(
          'UPS',
          `Token fetch failed: ${err.response?.status ?? 'network error'} — ${JSON.stringify(err.response?.data)}`,
        );
      }
      throw err;
    }
  }

  /** For testing: force the cache to expire so next call fetches a fresh token */
  invalidate(): void {
    this.cache = null;
  }
}
