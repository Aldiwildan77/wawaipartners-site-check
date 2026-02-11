import Fastify from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";

export const app = Fastify({
  logger: true,
}).withTypeProvider<ZodTypeProvider>();
