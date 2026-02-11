import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";

import { app } from "./app.js";
import { env } from "./config/index.js";

async function start() {
  // await app.register(scanRoutes);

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

  await app.listen({ port: env.PORT, host: env.HOST });
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
