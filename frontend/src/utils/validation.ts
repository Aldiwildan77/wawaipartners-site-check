// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates if a string is a valid URL
 * @param urlString - The URL string to validate
 * @returns true if the URL is valid, false otherwise
 */
export const isValidUrl = (urlString: string): boolean => {
  if (!urlString || urlString.trim().length === 0) return false;

  try {
    // Add protocol if missing
    let testUrl = urlString.trim();
    if (!testUrl.match(/^https?:\/\//i)) {
      testUrl = `https://${testUrl}`;
    }

    const urlObj = new URL(testUrl);

    // Must have valid protocol
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
      return false;
    }

    // Must have valid hostname
    if (!urlObj.hostname || urlObj.hostname.length < 3) {
      return false;
    }

    // Must have at least one dot in hostname (e.g., example.com)
    if (!urlObj.hostname.includes('.')) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
};

/**
 * Validates if a string is a valid email address
 * @param email - The email string to validate
 * @returns true if the email is valid, false otherwise
 */
export const isValidEmail = (email: string): boolean => {
  if (!email || email.trim().length === 0) return false;
  return EMAIL_REGEX.test(email.trim());
};
