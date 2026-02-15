import { FastifyReply, FastifyRequest } from "fastify";
import { RateLimiter } from "./rate-limiter.js";

/**
 * Create a Fastify preHandler hook for rate limiting
 * @param rateLimiter - Rate limiter instance
 * @param getIdentifier - Function to extract identifier from request (defaults to IP address)
 */
export function createRateLimitHook(
  rateLimiter: RateLimiter,
  getIdentifier?: (request: FastifyRequest) => string,
) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // Get identifier (IP address or custom identifier)
    const identifier = getIdentifier
      ? getIdentifier(request)
      : request.ip || request.socket.remoteAddress || "unknown";

    // Check rate limit
    const result = await rateLimiter.check(identifier);

    // Set rate limit headers
    reply.header("X-RateLimit-Limit", result.limit);
    reply.header("X-RateLimit-Remaining", result.remaining);
    reply.header("X-RateLimit-Reset", result.resetIn);

    // If rate limit exceeded, return 429 error
    if (!result.allowed) {
      return reply.status(429).send({
        error: "Too Many Requests",
        message: `Rate limit exceeded. Please try again in ${result.resetIn} seconds.`,
        retryAfter: result.resetIn,
      });
    }
  };
}
