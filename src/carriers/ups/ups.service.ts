import { ICarrier } from '../carrier.interface';
import { RateRequest, RateRequestSchema } from '../../domain/rate-request';
import { RateQuote } from '../../domain/rate-quote';
import { UpsClient } from './ups.client';
import { buildUpsRateRequest, parseUpsRateResponse } from './ups.mapper';
import { CarrierValidationError } from '../../errors/carrier-errors';

export class UpsService implements ICarrier {
  readonly name = 'UPS';

  constructor(
    private readonly client: UpsClient,
    private readonly accountNumber: string,
  ) {}

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    // Validate input before making any external call
    const parsed = RateRequestSchema.safeParse(request);
    if (!parsed.success) {
      throw new CarrierValidationError(
        'UPS',
        `Invalid rate request: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
      );
    }

    const upsRequest = buildUpsRateRequest(parsed.data, this.accountNumber);
    const upsResponse = await this.client.getRates(upsRequest);
    return parseUpsRateResponse(upsResponse);
  }
}
