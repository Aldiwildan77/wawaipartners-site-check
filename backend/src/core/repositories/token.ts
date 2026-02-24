/**
 * Port: token signing & verification.
 * Implemented by: infrastructure/auth/jose-token-repository.ts
 */
export interface ITokenRepository {
  signAccessToken(email: string): Promise<string>;
  signRefreshToken(email: string): Promise<string>;
  verifyAccessToken(token: string): Promise<string | null>;
  verifyRefreshToken(token: string): Promise<string | null>;

  /** Sign a short-lived OTP state token that carries the email + code hash. */
  signOTPState(email: string, codeHash: string): Promise<string>;
  /** Verify the state token; returns { email, hash } or null on failure/expiry. */
  verifyOTPState(stateToken: string): Promise<{ email: string; hash: string } | null>;
}
