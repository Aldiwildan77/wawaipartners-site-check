/**
 * Port: TOTP secret storage & verification.
 * Implemented by: repositories/admin-totp/repository.ts
 */
export interface IAdminTOTPRepository {
  /**
   * Generate a new TOTP secret for the email and persist it as pending.
   * If a record already exists it is replaced (upsert).
   */
  createOrReplaceSecret(email: string): Promise<{ secret: string; otpauthUrl: string }>;

  /**
   * Verify the TOTP token against the pending (unconfirmed) secret and,
   * if valid, mark it as confirmed.
   * Returns true on success, false if no pending secret exists or token is wrong.
   */
  confirmSecret(email: string, token: string): Promise<boolean>;

  /** Returns true if the email has an active (confirmed) TOTP secret. */
  hasConfirmedSecret(email: string): Promise<boolean>;

  /**
   * Verify a TOTP token against the confirmed secret.
   * Returns true if valid, false if no confirmed secret or token is wrong.
   */
  verifyToken(email: string, token: string): Promise<boolean>;

  /** Remove the TOTP secret record for the email (confirmed or pending). */
  deleteSecret(email: string): Promise<void>;
}
