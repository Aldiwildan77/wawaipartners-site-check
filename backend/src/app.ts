import cookie from "@fastify/cookie";
import Fastify from "fastify";
import { serializerCompiler, validatorCompiler, ZodTypeProvider } from "fastify-type-provider-zod";

export const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || "info",
    base: { pid: process.pid }, // remove hostname
    timestamp: () => `,"time":"${new Date().toISOString()}"`,
    formatters: {
      level: (label) => ({ level: label }),
    },
  },
}).withTypeProvider<ZodTypeProvider>();

app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

app.register(cookie);

app.get("/api/health", async (_req, reply) => {
  reply.send({ status: "ok", timestamp: new Date().toISOString() });
});
