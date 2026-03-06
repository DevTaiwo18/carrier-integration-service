import { z } from 'zod';

export const PackageSchema = z.object({
  weightLbs: z.number().positive(),
  lengthIn: z.number().positive(),
  widthIn: z.number().positive(),
  heightIn: z.number().positive(),
});

export type Package = z.infer<typeof PackageSchema>;
