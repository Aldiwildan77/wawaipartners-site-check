import { generateSecret, generateURI, verifySync } from "otplib";
/**
 * Adapter: IAdminTOTPRepository implemented with Kysely (MySQL) + otplib.
 */
export class AdminTOTPRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async createOrReplaceSecret(email) {
        const normalizedEmail = email.trim().toLowerCase();
        const secret = generateSecret();
        const otpauthUrl = generateURI({ issuer: "SiteCheck", label: normalizedEmail, secret });
        await this.db
            .insertInto("admin_totp_secrets")
            .values({ email: normalizedEmail, secret, confirmed: false })
            .onDuplicateKeyUpdate({ secret, confirmed: false })
            .execute();
        return { secret, otpauthUrl };
    }
    async confirmSecret(email, token) {
        const normalizedEmail = email.trim().toLowerCase();
        const row = await this.db
            .selectFrom("admin_totp_secrets")
            .select("secret")
            .where("email", "=", normalizedEmail)
            .where("confirmed", "=", false)
            .executeTakeFirst();
        if (!row)
            return false;
        if (!verifySync({ token: token.trim(), secret: row.secret }).valid)
            return false;
        await this.db
            .updateTable("admin_totp_secrets")
            .set({ confirmed: true })
            .where("email", "=", normalizedEmail)
            .execute();
        return true;
    }
    async hasConfirmedSecret(email) {
        const row = await this.db
            .selectFrom("admin_totp_secrets")
            .select("email")
            .where("email", "=", email.trim().toLowerCase())
            .where("confirmed", "=", true)
            .executeTakeFirst();
        return row !== undefined;
    }
    async verifyToken(email, token) {
        const row = await this.db
            .selectFrom("admin_totp_secrets")
            .select("secret")
            .where("email", "=", email.trim().toLowerCase())
            .where("confirmed", "=", true)
            .executeTakeFirst();
        if (!row)
            return false;
        return verifySync({ token: token.trim(), secret: row.secret }).valid;
    }
    async deleteSecret(email) {
        await this.db
            .deleteFrom("admin_totp_secrets")
            .where("email", "=", email.trim().toLowerCase())
            .execute();
    }
}
