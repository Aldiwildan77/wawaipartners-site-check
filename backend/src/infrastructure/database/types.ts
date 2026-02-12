import { ColumnType, Generated, Insertable, Selectable, Updateable } from "kysely";

export interface Database {
  scan_results: ScanResultsTable;
  scan_result_urls: ScanResultUrlsTable;
  scan_result_emails: ScanResultEmailsTable;
}

export interface ScanResultsTable {
  id: Generated<number>;
  serial: Generated<string>;
  email: string;
  status: "pending" | "completed" | "failed";
  checks: string[];
  result: unknown | null;
  completed_at: ColumnType<Date, Date | undefined, never>;
  created_at: ColumnType<Date, Date | undefined, never>;
  updated_at: ColumnType<Date, Date | undefined, never>;
  deleted_at: ColumnType<Date | null, Date | null | undefined, never>;
}

export type ScanResult = Selectable<ScanResultsTable>;
export type NewScanResult = Insertable<ScanResultsTable>;
export type ScanResultUpdate = Updateable<ScanResultsTable>;

export interface ScanResultUrlsTable {
  id: Generated<number>;
  scan_results_id: number;
  url: string;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export type ScanResultUrl = Selectable<ScanResultUrlsTable>;
export type NewScanResultUrl = Insertable<ScanResultUrlsTable>;

export interface ScanResultEmailsTable {
  id: Generated<number>;
  scan_results_id: number;
  email: string;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export type ScanResultEmail = Selectable<ScanResultEmailsTable>;
export type NewScanResultEmail = Insertable<ScanResultEmailsTable>;
