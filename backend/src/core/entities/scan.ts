type CreateScanRequest = {
  id: string;
  url: string;
  status: string;
  checks: string[];
};

type ScanResult = {
  serial: string;
  url: string;
  email: string;
  status: "pending" | "completed" | "failed";
  completedAt: Date | null;
  checks: string[];
  results: JSON | null;
  emails: string[];
  urls: string[];
};

type GenerateScanResultEmailData = {
  url: string;
  checks: string[];
  results: JSON | null;
  serial: string;
  completedAt: Date;
};

type UpdateScanRequest = {
  status: "pending" | "completed" | "failed";
  results?: JSON | null;
};

export { CreateScanRequest, GenerateScanResultEmailData, ScanResult, UpdateScanRequest };
