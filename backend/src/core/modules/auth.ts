import { createHash, randomInt } from "crypto";
import { IAdminTOTPRepository } from "../repositories/admin-totp.js";
import { ITokenRepository } from "../repositories/token.js";

type AuthServiceConfig = {
  tokenRepo: ITokenRepository;
  totpRepo: IAdminTOTPRepository;
};

export class AuthService {
  private tokenRepo: ITokenRepository;
  private totpRepo: IAdminTOTPRepository;

  constructor(config: AuthServiceConfig) {
    this.tokenRepo = config.tokenRepo;
    this.totpRepo = config.totpRepo;
  }

  // ---------------------------------------------------------------------------
  // OTP (email code)
  // ---------------------------------------------------------------------------

  async generateOTPCode(email: string): Promise<{ code: string; stateToken: string }> {
    const code = randomInt(100000, 999999).toString();
    const hash = createHash("sha256").update(code).digest("hex");
    const stateToken = await this.tokenRepo.signOTPState(email.trim().toLowerCase(), hash);
    return { code, stateToken };
  }

  /**
   * Verify an OTP code against the state token cookie.
   * Returns the email on success, null on failure.
   */
  async verifyOTPCode(stateToken: string, code: string): Promise<string | null> {
    const state = await this.tokenRepo.verifyOTPState(stateToken);
    if (!state) return null;
    const hash = createHash("sha256").update(code.trim()).digest("hex");
    return hash === state.hash ? state.email : null;
  }

  // ---------------------------------------------------------------------------
  // Session tokens
  // ---------------------------------------------------------------------------

  signAccessToken(email: string): Promise<string> {
    return this.tokenRepo.signAccessToken(email);
  }

  signRefreshToken(email: string): Promise<string> {
    return this.tokenRepo.signRefreshToken(email);
  }

  verifyAccessToken(token: string): Promise<string | null> {
    return this.tokenRepo.verifyAccessToken(token);
  }

  verifyRefreshToken(token: string): Promise<string | null> {
    return this.tokenRepo.verifyRefreshToken(token);
  }

  // ---------------------------------------------------------------------------
  // TOTP (authenticator app)
  // ---------------------------------------------------------------------------

  /** Generate a new TOTP secret and return the QR data. Side effect: overwrites any existing pending secret. */
  generateTOTPSetup(email: string): Promise<{ secret: string; otpauthUrl: string }> {
    return this.totpRepo.createOrReplaceSecret(email);
  }

  confirmTOTPSetup(email: string, token: string): Promise<boolean> {
    return this.totpRepo.confirmSecret(email, token);
  }

  hasConfirmedTOTP(email: string): Promise<boolean> {
    return this.totpRepo.hasConfirmedSecret(email);
  }

  removeTOTP(email: string): Promise<void> {
    return this.totpRepo.deleteSecret(email);
  }

  verifyTOTPToken(email: string, token: string): Promise<boolean> {
    return this.totpRepo.verifyToken(email, token);
  }
}
