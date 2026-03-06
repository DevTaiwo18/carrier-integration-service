import { RateRequest } from '../../domain/rate-request';
import { RateQuote } from '../../domain/rate-quote';
import { UpsRateRequest, UpsRatedShipment, UpsRateResponse } from './ups.types';

// Maps UPS service codes to human-readable names
const SERVICE_CODE_MAP: Record<string, string> = {
  '01': 'UPS Next Day Air',
  '02': 'UPS 2nd Day Air',
  '03': 'UPS Ground',
  '07': 'UPS Worldwide Express',
  '08': 'UPS Worldwide Expedited',
  '11': 'UPS Standard',
  '12': 'UPS 3 Day Select',
  '13': 'UPS Next Day Air Saver',
  '14': 'UPS Next Day Air Early',
  '54': 'UPS Worldwide Express Plus',
  '59': 'UPS 2nd Day Air A.M.',
  '65': 'UPS Worldwide Saver',
};

export function buildUpsRateRequest(request: RateRequest, accountNumber: string): UpsRateRequest {
  return {
    RateRequest: {
      Request: {
        // "Shop" returns all available services; "Rate" returns a single specific service
        RequestOption: request.serviceLevel ? 'Rate' : 'Shop',
      },
      Shipment: {
        Shipper: {
          Name: request.origin.name,
          ShipperNumber: accountNumber,
          Address: {
            AddressLine: request.origin.street1,
            City: request.origin.city,
            StateProvinceCode: request.origin.state,
            PostalCode: request.origin.postalCode,
            CountryCode: request.origin.countryCode,
          },
        },
        ShipTo: {
          Name: request.destination.name,
          Address: {
            AddressLine: request.destination.street1,
            City: request.destination.city,
            StateProvinceCode: request.destination.state,
            PostalCode: request.destination.postalCode,
            CountryCode: request.destination.countryCode,
          },
        },
        ShipFrom: {
          Name: request.origin.name,
          Address: {
            AddressLine: request.origin.street1,
            City: request.origin.city,
            StateProvinceCode: request.origin.state,
            PostalCode: request.origin.postalCode,
            CountryCode: request.origin.countryCode,
          },
        },
        ...(request.serviceLevel && {
          Service: { Code: serviceLevelToUpsCode(request.serviceLevel) },
        }),
        Package: {
          PackagingType: { Code: '02' }, // Customer-supplied packaging
          Dimensions: {
            UnitOfMeasurement: { Code: 'IN' },
            Length: String(request.package.lengthIn),
            Width: String(request.package.widthIn),
            Height: String(request.package.heightIn),
          },
          PackageWeight: {
            UnitOfMeasurement: { Code: 'LBS' },
            Weight: String(request.package.weightLbs),
          },
        },
      },
    },
  };
}

export function parseUpsRateResponse(response: UpsRateResponse): RateQuote[] {
  const shipments = response.RateResponse.RatedShipment;

  // UPS returns a single object when there's one result, array when multiple
  const list = Array.isArray(shipments) ? shipments : [shipments];

  return list.map(mapShipmentToQuote);
}

function mapShipmentToQuote(shipment: UpsRatedShipment): RateQuote {
  const code = shipment.Service.Code;

  return {
    carrier: 'UPS',
    service: SERVICE_CODE_MAP[code] ?? `UPS Service ${code}`,
    serviceCode: code,
    currency: shipment.TotalCharges.CurrencyCode,
    totalPrice: parseFloat(shipment.TotalCharges.MonetaryValue),
    estimatedDays: shipment.GuaranteedDelivery
      ? parseInt(shipment.GuaranteedDelivery.BusinessDaysInTransit, 10)
      : undefined,
  };
}

function serviceLevelToUpsCode(level: string): string {
  const map: Record<string, string> = {
    ground: '03',
    express: '02',
    overnight: '01',
    two_day: '02',
  };
  return map[level] ?? '03';
}
