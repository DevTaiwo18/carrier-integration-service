import { z } from 'zod';

export const AddressSchema = z.object({
  name: z.string().min(1),
  street1: z.string().min(1),
  street2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().length(2),       // e.g. "CA", "NY"
  postalCode: z.string().min(1),
  countryCode: z.string().length(2), // e.g. "US"
});

export type Address = z.infer<typeof AddressSchema>;
