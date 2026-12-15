import { createHmac, createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "awaaz_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

export type AdminSession = {
    role: "ADMIN";
    exp: number;
};

function getAdminPassword(): string | null {
    const value = process.env.ADMIN_PASSWORD?.trim();
    return value && value.length > 0 ? value : null;
}

function getSigningSecret(): string | null {
    const secret =
        process.env.ADMIN_SESSION_SECRET?.trim() || getAdminPassword();
    return secret && secret.length > 0 ? secret : null;
}

export function isAdminConfigured(): boolean {
    return getAdminPassword() !== null;
}

function sha256Buffer(value: string): Buffer {
    return createHash("sha256").update(value, "utf8").digest();
}

export function verifyAdminPassword(candidate: string): boolean {
    const expected = getAdminPassword();
    if (!expected || !candidate) return false;

    return timingSafeEqual(sha256Buffer(candidate), sha256Buffer(expected));
}

function signPayload(encodedPayload: string, secret: string): string {
    return createHmac("sha256", secret).update(encodedPayload).digest("hex");
}

export function createAdminSessionToken(): string | null {
    const secret = getSigningSecret();
    if (!secret) return null;

    const payload: AdminSession = {
        role: "ADMIN",
        exp: Date.now() + SESSION_TTL_MS,
    };

    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
        "base64url"
    );
    const signature = signPayload(encoded, secret);
    return `${encoded}.${signature}`;
}

export function verifyAdminSessionToken(token: string): AdminSession | null {
    const secret = getSigningSecret();
    if (!secret || !token) return null;

    const dotIndex = token.indexOf(".");
    if (dotIndex <= 0) return null;

    const encoded = token.slice(0, dotIndex);
    const providedSig = token.slice(dotIndex + 1);
    const expectedSig = signPayload(encoded, secret);

    const providedBuf = Buffer.from(providedSig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

    try {
        const parsed = JSON.parse(
            Buffer.from(encoded, "base64url").toString("utf8")
        ) as AdminSession;

        if (parsed.role !== "ADMIN" || typeof parsed.exp !== "number") {
            return null;
        }
        if (parsed.exp <= Date.now()) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

export async function getAdminSession(): Promise<AdminSession | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    if (!token) return null;

    return verifyAdminSessionToken(token);
}

export const ADMIN_COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
};
