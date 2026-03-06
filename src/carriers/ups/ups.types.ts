// Raw UPS API request and response shapes.
// These types are internal to the UPS carrier module — nothing outside should import them.

export interface UpsRateRequest {
  RateRequest: {
    Request: {
      RequestOption: string; // "Rate" for a single service, "Shop" for all services
    };
    Shipment: {
      Shipper: {
        Name: string;
        ShipperNumber: string; // UPS account number
        Address: UpsAddress;
      };
      ShipTo: {
        Name: string;
        Address: UpsAddress;
      };
      ShipFrom: {
        Name: string;
        Address: UpsAddress;
      };
      Service?: {
        Code: string; // e.g. "03" for UPS Ground
      };
      Package: {
        PackagingType: { Code: string };
        Dimensions: {
          UnitOfMeasurement: { Code: string }; // "IN"
          Length: string;
          Width: string;
          Height: string;
        };
        PackageWeight: {
          UnitOfMeasurement: { Code: string }; // "LBS"
          Weight: string;
        };
      };
    };
  };
}

export interface UpsAddress {
  AddressLine?: string;
  City: string;
  StateProvinceCode: string;
  PostalCode: string;
  CountryCode: string;
}

export interface UpsRateResponse {
  RateResponse: {
    Response: {
      ResponseStatus: {
        Code: string;
        Description: string;
      };
    };
    RatedShipment: UpsRatedShipment | UpsRatedShipment[];
  };
}

export interface UpsRatedShipment {
  Service: {
    Code: string; // e.g. "03"
  };
  TotalCharges: {
    CurrencyCode: string;
    MonetaryValue: string; // UPS returns prices as strings
  };
  GuaranteedDelivery?: {
    BusinessDaysInTransit: string;
  };
}

export interface UpsErrorResponse {
  response: {
    errors: Array<{
      code: string;
      message: string;
    }>;
  };
}
