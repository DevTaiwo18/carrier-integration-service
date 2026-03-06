import nock from 'nock';
import { TokenManager } from '../auth/token-manager';
import { UpsClient } from '../carriers/ups/ups.client';
import { UpsService } from '../carriers/ups/ups.service';
import { RateService } from '../services/rate-service';
import { buildUpsRateRequest, parseUpsRateResponse } from '../carriers/ups/ups.mapper';
import { CarrierAuthError, CarrierError, CarrierNetworkError, CarrierRateLimitError, CarrierValidationError } from '../errors/carrier-errors';
import upsRateResponse from '../mocks/ups-rate-response.json';
import upsAuthResponse from '../mocks/ups-auth-response.json';
import { RateRequest } from '../domain/rate-request';

const AUTH_URL = 'https://test.ups.com';
const API_URL = 'https://test.ups.com';
const AUTH_PATH = '/security/v1/oauth/token';
const RATE_PATH = '/api/rating/v2403/Rate';

const validRequest: RateRequest = {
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

function makeServices() {
  const tokenManager = new TokenManager('test-client-id', 'test-secret', `${AUTH_URL}${AUTH_PATH}`);
  const upsClient = new UpsClient(tokenManager, `${API_URL}/api`);
  const upsService = new UpsService(upsClient, 'TEST123');
  const rateService = new RateService(upsService);
  return { tokenManager, upsClient, upsService, rateService };
}

beforeEach(() => {
  nock.cleanAll();
});

afterAll(() => {
  nock.restore();
});

// ─── Request building ────────────────────────────────────────────────────────

describe('buildUpsRateRequest', () => {
  it('sets RequestOption to Shop when no serviceLevel specified', () => {
    const result = buildUpsRateRequest(validRequest, 'ACC123');
    expect(result.RateRequest.Request.RequestOption).toBe('Shop');
  });

  it('sets RequestOption to Rate and includes Service when serviceLevel is specified', () => {
    const result = buildUpsRateRequest({ ...validRequest, serviceLevel: 'ground' }, 'ACC123');
    expect(result.RateRequest.Request.RequestOption).toBe('Rate');
    expect(result.RateRequest.Shipment.Service?.Code).toBe('03');
  });

  it('maps origin address fields correctly', () => {
    const result = buildUpsRateRequest(validRequest, 'ACC123');
    const shipper = result.RateRequest.Shipment.Shipper;
    expect(shipper.Address.City).toBe('Atlanta');
    expect(shipper.Address.StateProvinceCode).toBe('GA');
    expect(shipper.Address.PostalCode).toBe('30301');
    expect(shipper.Address.CountryCode).toBe('US');
  });

  it('maps package dimensions and weight', () => {
    const result = buildUpsRateRequest(validRequest, 'ACC123');
    const pkg = result.RateRequest.Shipment.Package;
    expect(pkg.PackageWeight.Weight).toBe('5');
    expect(pkg.Dimensions.Length).toBe('12');
    expect(pkg.Dimensions.Width).toBe('8');
    expect(pkg.Dimensions.Height).toBe('6');
  });
});

// ─── Response parsing ────────────────────────────────────────────────────────

describe('parseUpsRateResponse', () => {
  it('parses multiple rated shipments into RateQuote array', () => {
    const quotes = parseUpsRateResponse(upsRateResponse as any);
    expect(quotes).toHaveLength(3);
  });

  it('maps service code to human-readable service name', () => {
    const quotes = parseUpsRateResponse(upsRateResponse as any);
    const ground = quotes.find((q) => q.serviceCode === '03');
    expect(ground?.service).toBe('UPS Ground');
    expect(ground?.carrier).toBe('UPS');
  });

  it('parses price as a number', () => {
    const quotes = parseUpsRateResponse(upsRateResponse as any);
    const ground = quotes.find((q) => q.serviceCode === '03');
    expect(ground?.totalPrice).toBe(12.45);
    expect(typeof ground?.totalPrice).toBe('number');
  });

  it('parses estimated transit days', () => {
    const quotes = parseUpsRateResponse(upsRateResponse as any);
    const overnight = quotes.find((q) => q.serviceCode === '01');
    expect(overnight?.estimatedDays).toBe(1);
  });

  it('handles single shipment object (not array) from UPS', () => {
    const singleShipmentResponse = {
      RateResponse: {
        Response: { ResponseStatus: { Code: '1', Description: 'Success' } },
        RatedShipment: upsRateResponse.RateResponse.RatedShipment[0],
      },
    };
    const quotes = parseUpsRateResponse(singleShipmentResponse as any);
    expect(quotes).toHaveLength(1);
  });
});

// ─── Auth token lifecycle ────────────────────────────────────────────────────

describe('TokenManager', () => {
  it('fetches and caches a token on first call', async () => {
    nock(AUTH_URL)
      .post(AUTH_PATH)
      .reply(200, { access_token: 'token-abc', expires_in: 14399 });

    const manager = new TokenManager('id', 'secret', `${AUTH_URL}${AUTH_PATH}`);
    const token = await manager.getToken();
    expect(token).toBe('token-abc');
  });

  it('reuses cached token without making a second HTTP call', async () => {
    // Only one HTTP call is registered — if a second is made, nock will throw
    nock(AUTH_URL)
      .post(AUTH_PATH)
      .once()
      .reply(200, { access_token: 'token-abc', expires_in: 14399 });

    const manager = new TokenManager('id', 'secret', `${AUTH_URL}${AUTH_PATH}`);
    await manager.getToken();
    const token2 = await manager.getToken(); // should use cache
    expect(token2).toBe('token-abc');
  });

  it('fetches a new token after invalidation', async () => {
    nock(AUTH_URL)
      .post(AUTH_PATH)
      .reply(200, { access_token: 'token-1', expires_in: 14399 });

    nock(AUTH_URL)
      .post(AUTH_PATH)
      .reply(200, { access_token: 'token-2', expires_in: 14399 });

    const manager = new TokenManager('id', 'secret', `${AUTH_URL}${AUTH_PATH}`);
    await manager.getToken();
    manager.invalidate();
    const token = await manager.getToken();
    expect(token).toBe('token-2');
  });

  it('throws CarrierAuthError on 401 response', async () => {
    nock(AUTH_URL)
      .post(AUTH_PATH)
      .reply(401, { error: 'invalid_client' });

    const manager = new TokenManager('bad-id', 'bad-secret', `${AUTH_URL}${AUTH_PATH}`);
    await expect(manager.getToken()).rejects.toThrow(CarrierAuthError);
  });
});

// ─── End-to-end rate fetch ───────────────────────────────────────────────────

describe('RateService end-to-end', () => {
  it('returns normalized rate quotes for a valid request', async () => {
    nock(AUTH_URL).post(AUTH_PATH).reply(200, { access_token: 'mock-token', expires_in: 14399 });
    nock(API_URL).post(RATE_PATH).reply(200, upsRateResponse);

    const { rateService } = makeServices();
    const quotes = await rateService.getRates(validRequest);

    expect(quotes.length).toBeGreaterThan(0);
    expect(quotes[0].carrier).toBe('UPS');
    // Should be sorted cheapest first
    expect(quotes[0].totalPrice).toBeLessThanOrEqual(quotes[1].totalPrice);
  });

  // Error tests go through UpsService directly because RateService uses Promise.allSettled
  // to support multi-carrier aggregation — a single carrier failure returns [] not a throw.
  // Testing error propagation at the UpsService layer is the correct boundary.
  it('throws CarrierError on UPS 500 response', async () => {
    nock(AUTH_URL).post(AUTH_PATH).reply(200, { access_token: 'mock-token', expires_in: 14399 });
    nock(API_URL).post(RATE_PATH).reply(500, {
      response: { errors: [{ code: '10001', message: 'Internal Server Error' }] },
    });

    const { upsService } = makeServices();
    await expect(upsService.getRates(validRequest)).rejects.toThrow(CarrierError);
  });

  it('throws CarrierRateLimitError on 429 response', async () => {
    nock(AUTH_URL).post(AUTH_PATH).reply(200, { access_token: 'mock-token', expires_in: 14399 });
    nock(API_URL).post(RATE_PATH).reply(429);

    const { upsService } = makeServices();
    await expect(upsService.getRates(validRequest)).rejects.toThrow(CarrierRateLimitError);
  });

  it('throws CarrierNetworkError on network failure', async () => {
    nock(AUTH_URL).post(AUTH_PATH).reply(200, { access_token: 'mock-token', expires_in: 14399 });
    nock(API_URL).post(RATE_PATH).replyWithError('network failure');

    const { upsService } = makeServices();
    await expect(upsService.getRates(validRequest)).rejects.toThrow(CarrierNetworkError);
  });

  it('throws CarrierValidationError on invalid request', async () => {
    const { upsService } = makeServices();

    const badRequest = { ...validRequest, package: { weightLbs: -1, lengthIn: 12, widthIn: 8, heightIn: 6 } };
    await expect(upsService.getRates(badRequest)).rejects.toThrow(CarrierValidationError);
  });
});
