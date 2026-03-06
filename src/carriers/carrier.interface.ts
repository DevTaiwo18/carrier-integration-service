import { RateRequest } from '../domain/rate-request';
import { RateQuote } from '../domain/rate-quote';

// Every carrier (UPS, FedEx, DHL, USPS) must implement this contract.
// Adding a new carrier = create a new class that implements this interface.
// Existing carrier code is never touched.
export interface ICarrier {
  readonly name: string;
  getRates(request: RateRequest): Promise<RateQuote[]>;
}
