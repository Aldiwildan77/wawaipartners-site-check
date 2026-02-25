type ShareVisibility = 'private' | 'unlisted' | 'public';

type SubmissionResponse = {
  id: string;
  url: string;
  email: string;
  checks: string[];
  status: string;
  createdAt: string;
};

type SubmissionDetailResponse = {
  serial: string;
  url: string;
  email: string;
  status: string;
  completedAt: string;
  checks: string[];
  result: unknown;
};

type SubmissionMetaResponse = {
  serial: string;
  url: string;
  email: string;
  status: string;
  completedAt: string;
  checks: string[];
  shareVisibility: ShareVisibility;
};

type SubmissionResultResponse = {
  result: unknown;
};

type EmailResponse = {
  email: string;
  count: number;
  lastSubmitted: string;
};

type PaginatedSubmissionsResponse = {
  submissions: SubmissionResponse[];
  nextCursor: string | null;
};

type PaginatedEmailsResponse = {
  emails: EmailResponse[];
  nextCursor: string | null;
};

type SubmissionsExportResponse = {
  submissions: SubmissionResponse[];
};

type EmailsExportResponse = {
  emails: EmailResponse[];
};

export {
  EmailResponse,
  EmailsExportResponse,
  PaginatedEmailsResponse,
  PaginatedSubmissionsResponse,
  ShareVisibility,
  SubmissionDetailResponse,
  SubmissionMetaResponse,
  SubmissionResultResponse,
  SubmissionResponse,
  SubmissionsExportResponse,
};
