import "dotenv/config";

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "staging"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.string().transform(Number).default(3000),
  TIMEZONE: z.string().default("UTC"),

  OPENROUTER_API_KEY: z.string().min(1),

  MAX_PAGES: z.string().transform(Number).default(50),
  SCAN_TIMEOUT_MS: z.string().transform(Number).default(15000),
});

export const env = envSchema.parse(process.env);
