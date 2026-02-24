import { createHash, randomInt } from "crypto";
export class AuthService {
    tokenRepo;
    totpRepo;
    constructor(config) {
        this.tokenRepo = config.tokenRepo;
        this.totpRepo = config.totpRepo;
    }
    // ---------------------------------------------------------------------------
    // OTP (email code)
    // ---------------------------------------------------------------------------
    async generateOTPCode(email) {
        const code = randomInt(100000, 999999).toString();
        const hash = createHash("sha256").update(code).digest("hex");
        const stateToken = await this.tokenRepo.signOTPState(email.trim().toLowerCase(), hash);
        return { code, stateToken };
    }
    /**
     * Verify an OTP code against the state token cookie.
     * Returns the email on success, null on failure.
     */
    async verifyOTPCode(stateToken, code) {
        const state = await this.tokenRepo.verifyOTPState(stateToken);
        if (!state)
            return null;
        const hash = createHash("sha256").update(code.trim()).digest("hex");
        return hash === state.hash ? state.email : null;
    }
    // ---------------------------------------------------------------------------
    // Session tokens
    // ---------------------------------------------------------------------------
    signAccessToken(email) {
        return this.tokenRepo.signAccessToken(email);
    }
    signRefreshToken(email) {
        return this.tokenRepo.signRefreshToken(email);
    }
    verifyAccessToken(token) {
        return this.tokenRepo.verifyAccessToken(token);
    }
    verifyRefreshToken(token) {
        return this.tokenRepo.verifyRefreshToken(token);
    }
    // ---------------------------------------------------------------------------
    // TOTP (authenticator app)
    // ---------------------------------------------------------------------------
    /** Generate a new TOTP secret and return the QR data. Side effect: overwrites any existing pending secret. */
    generateTOTPSetup(email) {
        return this.totpRepo.createOrReplaceSecret(email);
    }
    confirmTOTPSetup(email, token) {
        return this.totpRepo.confirmSecret(email, token);
    }
    hasConfirmedTOTP(email) {
        return this.totpRepo.hasConfirmedSecret(email);
    }
    removeTOTP(email) {
        return this.totpRepo.deleteSecret(email);
    }
    verifyTOTPToken(email, token) {
        return this.totpRepo.verifyToken(email, token);
    }
}
