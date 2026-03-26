/** Filter an unknown value to a string[] of valid URLs */
export function safeUrls(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return (arr as string[]).filter((u) => {
    try {
      new URL(u);
      return true;
    } catch {
      return false;
    }
  });
}

/** Filter an unknown value to a string[] of valid email addresses */
export function safeEmails(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return (arr as string[]).filter(
    (e) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e),
  );
}
