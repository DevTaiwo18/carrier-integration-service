import './config/env'; // validates env vars on startup
import { env } from './config/env';
import { TokenManager } from './auth/token-manager';
import { UpsClient } from './carriers/ups/ups.client';
import { UpsService } from './carriers/ups/ups.service';
import { RateService } from './services/rate-service';
import { RateRequest } from './domain/rate-request';

async function main() {
  const tokenManager = new TokenManager(env.UPS_CLIENT_ID, env.UPS_CLIENT_SECRET, env.UPS_AUTH_URL);
  const upsClient = new UpsClient(tokenManager, env.UPS_API_URL);
  const upsService = new UpsService(upsClient, env.UPS_ACCOUNT_NUMBER);
  const rateService = new RateService(upsService);

  const request: RateRequest = {
    origin: {
      name: 'Acme Warehouse',
      street1: '1000 Main St',
      city: 'Atlanta',
      state: 'GA',
      postalCode: '30301',
      countryCode: 'US',
    },
    destination: {
      name: 'Customer',
      street1: '500 Market St',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94105',
      countryCode: 'US',
    },
    package: {
      weightLbs: 5,
      lengthIn: 12,
      widthIn: 8,
      heightIn: 6,
    },
  };

  const quotes = await rateService.getRates(request);
  console.log('Rate quotes:', JSON.stringify(quotes, null, 2));
}

main().catch(console.error);
