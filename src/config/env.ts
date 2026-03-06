import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  UPS_CLIENT_ID: z.string().min(1),
  UPS_CLIENT_SECRET: z.string().min(1),
  UPS_AUTH_URL: z.string().url().default('https://wwwcie.ups.com/security/v1/oauth/token'),
  UPS_API_URL: z.string().url().default('https://wwwcie.ups.com/api'),
  UPS_ACCOUNT_NUMBER: z.string().min(1),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Missing or invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
