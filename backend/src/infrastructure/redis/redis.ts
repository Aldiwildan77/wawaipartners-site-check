import { Redis } from "ioredis";

import { env } from "../../config/index.js";

const redis = new Redis({
  host: env.REDIS_HOST || "localhost",
  port: parseInt(env.REDIS_PORT || "6379", 10),
  password: env.REDIS_PASSWORD || undefined,
});

export { redis };
