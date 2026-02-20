export type URLListEntry = {
  id: number;
  type: 'whitelist' | 'blacklist';
  matchType: 'domain' | 'exact';
  value: string;
  note: string | null;
  createdAt: string;
};

export type CreateURLListEntry = {
  type: 'whitelist' | 'blacklist';
  matchType: 'domain' | 'exact';
  value: string;
  note?: string;
};

export type URLListCheckResult = {
  type: 'whitelist' | 'blacklist';
  matchType: 'domain' | 'exact';
  value: string;
  note: string | null;
} | null;
