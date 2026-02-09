// In development, use Vite proxy by omitting the base URL
// In production, use VITE_API_URL environment variable
const API_BASE =
  import.meta.env.PROD && import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL
    : '';

export interface ScanRequest {
  url: string;
  checks: string[];
}

export interface ScanResponse {
  scan_id: string;
}

export interface StatusResponse {
  status: 'running' | 'completed' | 'failed';
  progress: number;
}

export interface ResultsRequest {
  email: string;
}

export interface ScanResult {
  scan_id: string;
  url: string;
  status: string;
  timestamp: string;
  page_counter?: {
    total: number;
    pages: string[];
  };
  link_checker?: {
    issues: Array<{
      page: string;
      link: string;
      status: number;
      type: string;
    }>;
  };
  content_checker?: {
    issues: Array<{
      page: string;
      text: string;
      type: string;
      suggestion?: string;
    }>;
  };
  ui_advice?: {
    advice: Array<{
      page: string;
      viewport: string;
      issues: string[];
    }>;
  };
}

export interface ResultsResponse {
  results: ScanResult;
}

export async function startScan(request: ScanRequest): Promise<ScanResponse> {
  const response = await fetch(`${API_BASE}/api/scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(`Failed to start scan: ${response.statusText}`);
  }

  return response.json();
}

export async function getScanStatus(scanId: string): Promise<StatusResponse> {
  const response = await fetch(`${API_BASE}/api/scan/${scanId}/status`);

  if (!response.ok) {
    throw new Error(`Failed to get scan status: ${response.statusText}`);
  }

  return response.json();
}

export async function getResults(
  scanId: string,
  email: string,
): Promise<ResultsResponse> {
  const response = await fetch(`${API_BASE}/api/scan/${scanId}/results`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    throw new Error(`Failed to get results: ${response.statusText}`);
  }

  return response.json();
}
