/**
 * Safely parse a value that may already be a parsed object (MySQL JSON column
 * auto-deserialized by mysql2) or still a raw JSON string (legacy rows /
 * non-auto-parsing drivers).
 */
export function safeParse(value) {
    if (value === null || value === undefined)
        return null;
    if (typeof value === "string") {
        try {
            return JSON.parse(value);
        }
        catch {
            return null;
        }
    }
    return value;
}
/**
 * Parse the `checks` field which may arrive as:
 * - already-parsed array (mysql2 JSON auto-deserialize)
 * - JSON string: '["page_counter","link_checker"]'
 * - legacy comma-separated string: "page_counter,link_checker"
 */
export function parseChecks(value) {
    if (Array.isArray(value))
        return value;
    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [String(parsed)];
        }
        catch {
            return value.split(",").map((s) => s.trim()).filter(Boolean);
        }
    }
    return [];
}
