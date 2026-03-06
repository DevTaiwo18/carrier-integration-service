import { ICarrier } from '../carriers/carrier.interface';
import { RateRequest } from '../domain/rate-request';
import { RateQuote } from '../domain/rate-quote';

// The public-facing entry point. Callers work with this class — never directly with a carrier.
// Supports multiple carriers: pass one or more, get aggregated results.
export class RateService {
  private readonly carriers: ICarrier[];

  constructor(...carriers: ICarrier[]) {
    if (carriers.length === 0) {
      throw new Error('RateService requires at least one carrier');
    }
    this.carriers = carriers;
  }

  // Fetch rates from all registered carriers and return a flat, sorted list
  async getRates(request: RateRequest): Promise<RateQuote[]> {
    const results = await Promise.allSettled(
      this.carriers.map((carrier) => carrier.getRates(request)),
    );

    const quotes: RateQuote[] = [];

    for (const result of results) {
      if (result.status === 'fulfilled') {
        quotes.push(...result.value);
      }
      // Fulfilled rejections are intentionally not swallowed in a real system
      // you'd log them here (e.g. logger.warn) and continue with other carriers
    }

    // Sort by price ascending so cheapest option is always first
    return quotes.sort((a, b) => a.totalPrice - b.totalPrice);
  }
}
