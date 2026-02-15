import { CrawlResult } from "../modules/crawler/types.js";

type CreateScanRequest = {
  id: string;
  url: string;
  status: string;
  checks: string[];
  email?: string;
};

type ScanResult = {
  serial: string;
  url: string;
  email: string;
  status: "pending" | "completed" | "failed" | "running";
  completedAt: string;
  checks: string[];
  result: CrawlResult | null;
  emails?: string[];
  urls?: string[];
};

type GenerateScanResultEmailData = {
  url: string;
  checks: string[];
  result: CrawlResult | null;
  serial: string;
  completedAt: Date | string;
};

type UpdateScanRequest = {
  status: "pending" | "completed" | "failed" | "running" | "cancelled";
  result?: CrawlResult | null;
};

export { CreateScanRequest, GenerateScanResultEmailData, ScanResult, UpdateScanRequest };
