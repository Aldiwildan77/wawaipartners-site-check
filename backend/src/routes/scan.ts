import { FastifyInstance } from "fastify";
import { nanoid } from "nanoid";
import { z } from "zod";

import { ZodTypeProvider } from "fastify-type-provider-zod";
import { env } from "../config/index.js";
import { crawl } from "../crawler/index.js";
import { crawlResultSchema } from "../crawler/schema.js";
import { scanStore } from "../store/scan.js";

export async function scan(app: FastifyInstance) {
  const appRoute = app.withTypeProvider<ZodTypeProvider>();

  appRoute.post(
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
            scanId: z.string(),
            status: z.string(),
            result: crawlResultSchema.nullable(),
          }),
        },
      },
    },
    async (req) => {
      const { url, checks } = req.body;
      const scanId = `scan_${nanoid(8)}`;

      // Initialize scan record
      scanStore.create(scanId);

      try {
        const result = await crawl(url, {
          maxDepth: 3,
          maxPages: env.MAX_PAGES,
          timeoutMs: env.SCAN_TIMEOUT_MS,
          checks: checks || ["page_counter", "link_checker", "content_checker", "ui_advice"],
        });
        console.log("Crawl Result:", result);
        scanStore.complete(scanId, result);

        return {
          scanId,
          status: "completed",
          result,
        };
      } catch (err) {
        console.error(err);
        scanStore.fail(scanId, (err as Error).message);

        return {
          scanId,
          status: "failed",
          result: null,
        };
      }
    },
  );
}
