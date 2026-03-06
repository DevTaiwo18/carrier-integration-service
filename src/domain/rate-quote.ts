// Normalized rate quote returned to the caller.
// The caller never sees raw UPS/FedEx response shapes — only this.
export interface RateQuote {
  carrier: string;          // e.g. "UPS"
  service: string;          // e.g. "UPS Ground"
  serviceCode: string;      // e.g. "03"
  currency: string;         // e.g. "USD"
  totalPrice: number;       // e.g. 12.45
  estimatedDays?: number;   // business days in transit (when provided by carrier)
}
