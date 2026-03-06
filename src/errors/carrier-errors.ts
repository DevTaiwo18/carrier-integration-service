export class CarrierError extends Error {
  constructor(
    public readonly carrier: string,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'CarrierError';
  }
}

export class CarrierAuthError extends CarrierError {
  constructor(carrier: string, message: string) {
    super(carrier, 'AUTH_ERROR', message);
    this.name = 'CarrierAuthError';
  }
}

export class CarrierRateLimitError extends CarrierError {
  constructor(carrier: string) {
    super(carrier, 'RATE_LIMIT', `${carrier} API rate limit exceeded`);
    this.name = 'CarrierRateLimitError';
  }
}

export class CarrierValidationError extends CarrierError {
  constructor(carrier: string, message: string) {
    super(carrier, 'VALIDATION_ERROR', message);
    this.name = 'CarrierValidationError';
  }
}

export class CarrierNetworkError extends CarrierError {
  constructor(carrier: string, message: string) {
    super(carrier, 'NETWORK_ERROR', message);
    this.name = 'CarrierNetworkError';
  }
}
