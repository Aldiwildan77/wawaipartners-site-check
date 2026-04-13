import "dotenv/config";
import { z } from "zod";
const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "staging"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.string().transform(Number).default(3000),
    TIMEZONE: z.string().default("UTC"),
    OPENROUTER_API_KEY: z.string().min(1),
    OPENROUTER_MANAGEMENT_KEY: z.string().optional(),
    LLM_MODEL: z.string().default("x-ai/grok-4.1-fast"),
    LLM_MAX_TOKENS: z.string().transform(Number).default(30000),
    LLM_TEMPERATURE: z.string().default("0.3").transform(Number),
    LLM_REASONING_EFFORT: z
        .enum(["none", "minimal", "low", "medium", "high", "xhigh"])
        .default("none"),
    MAX_PAGES: z.string().transform(Number).default(50),
    SCAN_TIMEOUT_MS: z.string().transform(Number).default(30000),
    CONTENT_TEXT_LIMIT: z.string().transform(Number).default(12000),
    CONTENT_CHECK_MAX_PAGES: z.string().transform(Number).default(5),
    RESULT_RETENTION_DAYS: z.string().transform(Number).default(14),
    DATABASE_HOST: z.string().default("localhost"),
    DATABASE_PORT: z.string().transform(Number).default(3306),
    DATABASE_USER: z.string().default("admin"),
    DATABASE_PASSWORD: z.string().default("123"),
    DATABASE_NAME: z.string().default("test"),
    DATABASE_CONNECTION_LIMIT: z.string().transform(Number).default(10),
    DATABASE_DEBUG: z.boolean().default(false),
    REDIS_HOST: z.string().optional(),
    REDIS_PORT: z.string().optional(),
    REDIS_USERNAME: z.string().optional(),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_KEY_PREFIX: z.string().optional(),
    // Email provider type: 'smtp' or 'gmail'
    EMAIL_PROVIDER: z.enum(["smtp", "gmail"]).default("smtp"),
    // SMTP/Gmail Configuration (reused for both providers)
    // For Gmail: SMTP_USER = your Gmail address, SMTP_PASSWORD = App Password
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.string().transform(Number).optional(),
    SMTP_SECURE: z
        .string()
        .default("false")
        .transform((val) => val === "true"),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    EMAIL_FROM: z.string().email().default("noreply@sitecheck.wawaipartners.com"),
    // Optional CC/BCC emails (comma-separated for multiple)
    CC_EMAIL: z.string().optional(),
    BCC_EMAIL: z.string().optional(),
    // PDF Generation
    ENABLE_PDF_GENERATION: z
        .string()
        .default("false")
        .transform((val) => val === "true"),
    // Admin emails (comma-separated list of allowed admin emails)
    ADMIN_EMAILS: z
        .string()
        .default("")
        .transform((val) => val
        .split(",")
        .map((email) => email.trim())
        .filter(Boolean)),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    METRICS_ENABLED: z
        .string()
        .default("false")
        .transform((val) => val === "true"),
    METRICS_TOKEN: z.string().optional(), // if set, require Authorization: Bearer <token>
    WORKER_METRICS_PORT: z.string().transform(Number).default(9091),
    // Reduced from 5 → 2 to limit simultaneous Chrome processes and cut CPU/RAM usage
    CRAWL_WORKER_CONCURRENCY: z.string().transform(Number).default(2),
    EMAIL_WORKER_CONCURRENCY: z.string().transform(Number).default(10),
    MAX_QUEUE_LENGTH: z.string().transform(Number).default(20),
});
export const env = envSchema.parse(process.env);
