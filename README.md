# Carrier Integration Service

A TypeScript service that integrates with shipping carriers to fetch real-time rate quotes. Currently supports UPS, with a clean extension pattern for adding FedEx, DHL, USPS, and others without modifying existing code.

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your UPS credentials (see [UPS Developer Portal](https://developer.ups.com)).

### 3. Run tests

```bash
npm test
```

### 4. Run the demo CLI

```bash
npm run dev
```

---

## Architecture

```
src/
├── domain/          # Internal types: Address, Package, RateRequest, RateQuote
├── carriers/
│   ├── carrier.interface.ts   # ICarrier contract every carrier implements
│   └── ups/
│       ├── ups.types.ts       # Raw UPS API request/response shapes (internal only)
│       ├── ups.client.ts      # HTTP layer — handles auth headers, errors, timeouts
│       ├── ups.mapper.ts      # Transforms UPS shapes ↔ domain models
│       └── ups.service.ts     # Implements ICarrier, validates input, orchestrates
├── auth/
│   └── token-manager.ts      # UPS OAuth 2.0: acquire, cache, refresh tokens
├── services/
│   └── rate-service.ts       # Public API — accepts any ICarrier(s), aggregates results
├── config/
│   └── env.ts                # Validates env vars at startup with Zod
├── errors/
│   └── carrier-errors.ts     # Structured error hierarchy
└── mocks/                    # Realistic UPS API payloads for tests
```

### Key Design Decisions

**1. Carrier interface as the extension point**

`ICarrier` defines a single contract (`getRates`). Adding FedEx means creating `src/carriers/fedex/` with `fedex.client.ts`, `fedex.mapper.ts`, and `fedex.service.ts` — zero changes to UPS code. `RateService` accepts any number of carriers and aggregates results.

**2. Hard separation between internal and external types**

`ups.types.ts` contains raw UPS API shapes. Nothing outside the `ups/` folder imports them. `ups.mapper.ts` is the only place that knows how to translate between UPS shapes and domain models. This means if UPS changes their API schema, only the mapper needs to change.

**3. Token manager is transparent to callers**

`TokenManager` caches tokens in memory and refreshes automatically before expiry. `UpsClient` calls `getToken()` before every request — callers never think about auth.

**4. Validation at the service boundary**

`UpsService.getRates()` validates the request with Zod before making any external call. Invalid input throws `CarrierValidationError` immediately — no wasted HTTP calls.

**5. `RateService` uses `Promise.allSettled`**

When querying multiple carriers, one carrier failing should not prevent results from others from returning. Failed carriers are silently skipped (in production, you'd log these). Results are sorted by price ascending.

---

## Adding a New Carrier (e.g. FedEx)

1. Create `src/carriers/fedex/fedex.types.ts` — FedEx raw API shapes
2. Create `src/carriers/fedex/fedex.mapper.ts` — maps FedEx ↔ domain models
3. Create `src/carriers/fedex/fedex.client.ts` — HTTP + auth for FedEx
4. Create `src/carriers/fedex/fedex.service.ts` implementing `ICarrier`
5. Pass `new FedExService(...)` to `RateService` alongside `UpsService`

No existing files change.

---

## Error Types

| Error Class             | When it's thrown                                 |
|-------------------------|--------------------------------------------------|
| `CarrierAuthError`      | OAuth token fetch fails (bad credentials, 401)   |
| `CarrierRateLimitError` | Carrier returns 429                              |
| `CarrierNetworkError`   | Timeout or no response from carrier              |
| `CarrierValidationError`| Invalid input caught before any HTTP call        |
| `CarrierError`          | Base class — any other carrier HTTP error        |

---

## What I Would Improve Given More Time

- **Persistent token cache** — currently in-memory only. A Redis cache would support multiple instances without each one fetching its own token.
- **Retry logic with exponential backoff** — transient network errors should retry automatically before surfacing as errors.
- **Request/response logging** — structured logs (e.g. with `pino`) for every carrier call to aid debugging in production.
- **FedEx and USPS implementations** — the architecture supports them; just needs the implementation modules.
- **Label purchase and tracking operations** — `ICarrier` could be extended with `purchaseLabel()` and `trackShipment()` following the same pattern.
- **Test coverage reporting** — add `--coverage` to the test script and enforce a minimum threshold in CI.
