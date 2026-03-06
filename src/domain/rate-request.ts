import { z } from 'zod';
import { AddressSchema } from './address';
import { PackageSchema } from './package';

// Optional: caller can request a specific service level or get all available rates
export const ServiceLevelSchema = z.enum([
  'ground',
  'express',
  'overnight',
  'two_day',
]);

export type ServiceLevel = z.infer<typeof ServiceLevelSchema>;

export const RateRequestSchema = z.object({
  origin: AddressSchema,
  destination: AddressSchema,
  package: PackageSchema,
  // If omitted, returns all available service levels
  serviceLevel: ServiceLevelSchema.optional(),
});

export type RateRequest = z.infer<typeof RateRequestSchema>;
