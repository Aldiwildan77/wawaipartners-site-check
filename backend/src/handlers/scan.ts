import { FastifyInstance } from "fastify";
import { z } from "zod";

import { randomUUID } from "crypto";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { crawlResultSchema } from "../core/modules/crawler/schema.js";
import { ScanService } from "../core/modules/scan.js";

class ScanHandler {
  private scanService: ScanService;
  private app: FastifyInstance;

  constructor(scanService: ScanService, app: FastifyInstance) {
    this.scanService = scanService;
    this.app = app;
  }

  async handleScan() {
    const appRouter = this.app.withTypeProvider<ZodTypeProvider>();

    appRouter.post(
      "/api/scan",
      {
        schema: {
          tags: ["Scan"],
          summary: "Start website scan",
          body: z.object({
            url: z.url(),
            checks: z
              .array(z.enum(["page_counter", "link_checker", "content_checker", "ui_advice"]))
              .optional()
              .default(["page_counter", "link_checker", "content_checker", "ui_advice"]),
          }),
          response: {
            200: z.object({
              status: z.string(),
              result: crawlResultSchema.nullable(),
            }),
            500: z.object({
              message: z.string(),
            }),
          },
        },
      },
      async (req) => {
        const { url, checks } = req.body;
        const scanId = randomUUID();

        try {
          const result = await this.scanService.executeScan({
            scanId,
            url,
            checks: checks,
          });

          if (!result) {
            console.error(`Scan failed for ${url}`);
            throw new Error("Scan failed");
          }

          return result;
        } catch (err) {
          console.error(err);

          return {
            scanId,
            status: "failed",
            result: null,
          };
        }
      },
    );
  }
}

export { ScanHandler };
