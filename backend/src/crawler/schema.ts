import { z } from "zod";

export const linkItemSchema = z.object({
  url: z.string().url(),
  status: z.number(),
});

export const linkReportSchema = z.object({
  total: z.number(),
  ok: z.number(),
  broken: z.array(linkItemSchema),
  serverError: z.array(linkItemSchema),
  blocked: z.array(linkItemSchema),
  failed: z.array(linkItemSchema),
});

export const crawledPageSchema = z.object({
  url: z.string().url(),
  links: z.array(z.string().url()),
});

export const crawlResultSchema = z.object({
  pages: z.array(crawledPageSchema),
  visited: z.number(),
  linkReport: linkReportSchema,
});
