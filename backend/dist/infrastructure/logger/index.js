const BASE_KEYS = ["level", "time", "pid", "msg"];
function serializeExtra(extra) {
    if (extra === undefined || extra === null)
        return {};
    if (extra instanceof Error) {
        return { err: { message: extra.message, name: extra.name, stack: extra.stack } };
    }
    if (typeof extra === "object")
        return extra;
    return { extra };
}
function orderedStringify(base, extras) {
    const obj = {};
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
function emit(level, msg, extra) {
    const base = { level, time: new Date().toISOString(), pid: process.pid, msg };
    const extras = serializeExtra(extra);
    const line = orderedStringify(base, extras) + "\n";
    if (level === "error" || level === "warn") {
        process.stderr.write(line);
    }
    else {
        process.stdout.write(line);
    }
}
export const logger = {
    debug: (msg, extra) => emit("debug", msg, extra),
    info: (msg, extra) => emit("info", msg, extra),
    warn: (msg, extra) => emit("warn", msg, extra),
    error: (msg, extra) => emit("error", msg, extra),
};
