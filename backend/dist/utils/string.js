/** HTML-escape a string for safe embedding in HTML */
export function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
/** Capitalize the first letter of a string */
export function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}
