type LogLevel = "debug" | "info" | "warn" | "error";

const BASE_KEYS = ["level", "time", "pid", "msg"] as const;

function serializeExtra(extra: unknown): Record<string, unknown> {
  if (extra === undefined || extra === null) return {};
  if (extra instanceof Error) {
    return { err: { message: extra.message, name: extra.name, stack: extra.stack } };
  }
  if (typeof extra === "object") return extra as Record<string, unknown>;
  return { extra };
}

function orderedStringify(base: Record<string, unknown>, extras: Record<string, unknown>): string {
  const obj: Record<string, unknown> = {};

  // Base fields always first, in declaration order
  for (const key of BASE_KEYS) {
    obj[key] = base[key];
  }

  // Extra fields after, skipping any that would shadow base fields
  for (const key of Object.keys(extras)) {
    if (!(key in obj)) {
      obj[key] = extras[key];
    }
  }

  return JSON.stringify(obj);
}

function emit(level: LogLevel, msg: string, extra?: unknown): void {
  const base = { level, time: new Date().toISOString(), pid: process.pid, msg };
  const extras = serializeExtra(extra);
  const line = orderedStringify(base, extras) + "\n";

  if (level === "error" || level === "warn") {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

export const logger = {
  debug: (msg: string, extra?: unknown) => emit("debug", msg, extra),
  info: (msg: string, extra?: unknown) => emit("info", msg, extra),
  warn: (msg: string, extra?: unknown) => emit("warn", msg, extra),
  error: (msg: string, extra?: unknown) => emit("error", msg, extra),
};
