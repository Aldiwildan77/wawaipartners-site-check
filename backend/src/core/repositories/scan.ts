import { ScanResult, ScanResultMeta } from "../../infrastructure/database/types.js";
import { CreateScanRequest, UpdateScanRequest } from "../entities/scan.js";

export interface IScanRepository {
  create(scan: CreateScanRequest): Promise<void>;
  update(id: string, data: UpdateScanRequest): Promise<void>;
  findById(id: string): Promise<ScanResult | null>;
  findByIdMeta(id: string): Promise<ScanResultMeta | null>;
  addEmail(scanId: string, email: string): Promise<void>;
  findAll(limit?: number, offset?: number): Promise<ScanResult[]>;
  findWithCursor(limit: number, cursor?: string): Promise<{ results: ScanResultMeta[]; nextCursor: string | null }>;
  findUniqueEmails(): Promise<Array<{ email: string; count: number; lastSubmitted: Date | string }>>;
  findUniqueEmailsWithCursor(limit: number, cursor?: string): Promise<{ results: Array<{ email: string; count: number; lastSubmitted: Date | string }>; nextCursor: string | null }>;
  findByDateRange(startDate: string, endDate: string): Promise<ScanResult[]>;
  findUniqueEmailsByDateRange(startDate: string, endDate: string): Promise<Array<{ email: string; count: number; lastSubmitted: Date | string }>>;
  updateVisibility(id: string, visibility: 'private' | 'unlisted' | 'public'): Promise<void>;
  truncateOldResults(olderThanDays: number): Promise<number>;
}
