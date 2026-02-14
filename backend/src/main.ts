import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";

import { jsonSchemaTransform } from "fastify-type-provider-zod";
import { app } from "./app.js";
import { env } from "./config/index.js";
import { ScanService } from "./core/modules/scan.js";
import { ScanHandler } from "./handlers/scan.js";
import { db } from "./infrastructure/database/database.js";
import { Mailer } from "./infrastructure/mailer/mailer.js";
import { ScanRepository } from "./repositories/scan/repository.js";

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

  const scanRepository = new ScanRepository(db);

  const mailer = new Mailer({
    host: env.SMTP_HOST!,
    port: env.SMTP_PORT!,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER!,
    pass: env.SMTP_PASSWORD!,
  });

  const scanService = new ScanService({
    mailer,
    repository: scanRepository,
    maxPages: env.MAX_PAGES,
    timeoutMs: env.SCAN_TIMEOUT_MS,
  });

  app.decorate("scanRepository", scanRepository);
  app.decorate("mailer", mailer);
  app.decorate("scanService", scanService);

  const scan = new ScanHandler(scanService, app);

  await app.register(scan.handleScan.bind(scan));
  await app.register(scan.handleGetScanResult.bind(scan));
  await app.register(scan.handleSubmitEmailScan.bind(scan));

  await app.listen({ port: env.PORT, host: env.HOST });
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
