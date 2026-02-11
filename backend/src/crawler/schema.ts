import { z } from "zod";

export const linkItemSchema = z.object({
  url: z.string().url(),
  httpCode: z.number().optional(),
  httpCodeText: z.string().optional(),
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
  pageCount: z.number(),
  pageUrls: z.array(z.string().url()),
  subdomainPageCount: z.number(),
  subdomainPageUrls: z.array(z.string().url()),
  emails: z.array(z.string().email()),
  linkReport: linkReportSchema,
});
