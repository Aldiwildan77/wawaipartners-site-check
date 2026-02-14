import { ScanResult } from "../../infrastructure/database/types.js";
import { CreateScanRequest, UpdateScanRequest } from "../entities/scan.js";

export interface IScanRepository {
  create(scan: CreateScanRequest): Promise<void>;
  update(id: string, data: UpdateScanRequest): Promise<void>;
  findById(id: string): Promise<ScanResult | null>;
  addEmail(scanId: string, email: string): Promise<void>;
}
