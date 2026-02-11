type ScanStatus = "running" | "completed" | "failed";

interface ScanRecord {
  status: ScanStatus;
  result?: unknown;
  error?: string;
}

const store = new Map<string, ScanRecord>();

export const scanStore = {
  create(id: string) {
    store.set(id, { status: "running" });
  },

  complete(id: string, result: unknown) {
    store.set(id, { status: "completed", result });
  },

  fail(id: string, error: string) {
    store.set(id, { status: "failed", error });
  },

  get(id: string) {
    return store.get(id);
  },
};
