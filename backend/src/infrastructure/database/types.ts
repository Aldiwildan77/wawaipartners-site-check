import { ColumnType, Generated, Insertable, Selectable, Updateable } from "kysely";

export interface Database {
  scan_results: ScanResultsTable;
  scan_result_emails: ScanResultEmailsTable;
  url_lists: URLListsTable;
  admin_totp_secrets: AdminTotpSecretsTable;
}

export interface ScanResultsTable {
  id: Generated<number>;
  serial: Generated<string>;
  email: string;
  url: string;
  status: "pending" | "running" | "completed" | "failed";
  checks: string; // JSON string
  result: string | null; // JSON string
  share_visibility: ColumnType<
    'private' | 'unlisted' | 'public',
    'private' | 'unlisted' | 'public' | undefined,
    'private' | 'unlisted' | 'public'
  >;
  completed_at: ColumnType<Date, Date | undefined, never>;
  created_at: ColumnType<Date, Date | undefined, never>;
  updated_at: ColumnType<Date, Date | undefined, never>;
  deleted_at: ColumnType<Date | null, Date | null | undefined, never>;
}

export type ScanResult = Selectable<ScanResultsTable>;
export type ScanResultMeta = Omit<ScanResult, 'result'>;
export type NewScanResult = Insertable<ScanResultsTable>;
export type ScanResultUpdate = Updateable<ScanResultsTable>;

export interface ScanResultEmailsTable {
  id: Generated<number>;
  scan_results_id: number;
  email: string;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export type ScanResultEmail = Selectable<ScanResultEmailsTable>;
export type NewScanResultEmail = Insertable<ScanResultEmailsTable>;

export interface URLListsTable {
  id: Generated<number>;
  type: 'whitelist' | 'blacklist';
  match_type: 'domain' | 'exact';
  value: string;
  note: string | null;
  created_at: ColumnType<Date, Date | undefined, never>;
  updated_at: ColumnType<Date, Date | undefined, never>;
}

export interface AdminTotpSecretsTable {
  email: string;
  secret: string;
  confirmed: boolean;
  created_at: ColumnType<Date, Date | undefined, never>;
}
