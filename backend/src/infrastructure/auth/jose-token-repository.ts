import { SignJWT, jwtVerify } from "jose";
import { ITokenRepository } from "../../core/repositories/token.js";

const ACCESS_TOKEN_TTL = "1h";
const REFRESH_TOKEN_TTL = "7d";
const OTP_STATE_TTL = "5m";

/**
 * Adapter: ITokenRepository implemented with the `jose` JWT library.
 */
export class JoseTokenRepository implements ITokenRepository {
  private secret: Uint8Array;

  constructor(jwtSecret: string) {
    this.secret = new TextEncoder().encode(jwtSecret);
  }

  async signAccessToken(email: string): Promise<string> {
    return new SignJWT({ sub: email, type: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_TTL)
      .sign(this.secret);
  }

  async signRefreshToken(email: string): Promise<string> {
    return new SignJWT({ sub: email, type: "refresh" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(REFRESH_TOKEN_TTL)
      .sign(this.secret);
  }

  async verifyAccessToken(token: string): Promise<string | null> {
    try {
      const { payload } = await jwtVerify(token, this.secret);
      if (payload["type"] !== "access") return null;
      return typeof payload.sub === "string" ? payload.sub : null;
    } catch {
      return null;
    }
  }

  async verifyRefreshToken(token: string): Promise<string | null> {
    try {
      const { payload } = await jwtVerify(token, this.secret);
      if (payload["type"] !== "refresh") return null;
      return typeof payload.sub === "string" ? payload.sub : null;
    } catch {
      return null;
    }
  }

  async signOTPState(email: string, codeHash: string): Promise<string> {
    return new SignJWT({ sub: email, h: codeHash })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(OTP_STATE_TTL)
      .sign(this.secret);
  }

  async verifyOTPState(stateToken: string): Promise<{ email: string; hash: string } | null> {
    try {
      const { payload } = await jwtVerify(stateToken, this.secret);
      if (typeof payload.sub !== "string" || typeof payload.h !== "string") return null;
      return { email: payload.sub, hash: payload.h };
    } catch {
      return null;
    }
  }
}
