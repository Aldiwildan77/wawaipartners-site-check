import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";

import { jsonSchemaTransform } from "fastify-type-provider-zod";
import { app } from "./app.js";
import { env } from "./config/index.js";
import { scan } from "./routes/scan.js";

async function start() {
  if (env.NODE_ENV === "development") {
    // Swagger JSON
    await app.register(swagger, {
      openapi: {
        info: {
          title: "WawaiPartners SiteCheck API",
          description: "API for website scanning and QA checks for WawaiPartners",
          version: "1.0.0",
        },
        servers: [{ url: `${env.HOST}:${env.PORT}` }],
      },
      transform: jsonSchemaTransform,
    });

    // Swagger UI
    await app.register(swaggerUI, {
      routePrefix: "/docs",
      uiConfig: {
        docExpansion: "list",
        deepLinking: false,
      },
    });
  }

  await app.register(scan);
  await app.listen({ port: env.PORT, host: env.HOST });
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
