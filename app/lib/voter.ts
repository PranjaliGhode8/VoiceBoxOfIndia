import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const VOTER_COOKIE_NAME = "awaaz_voter_id";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getOrCreateVoterToken(): Promise<{
    token: string;
    isNew: boolean;
}> {
    const cookieStore = await cookies();
    const existing = cookieStore.get(VOTER_COOKIE_NAME)?.value?.trim();
    if (existing && existing.length >= 16 && existing.length <= 128) {
        return { token: existing, isNew: false };
    }
    return { token: randomUUID(), isNew: true };
}

export async function getExistingVoterToken(): Promise<string | null> {
    const cookieStore = await cookies();
    const existing = cookieStore.get(VOTER_COOKIE_NAME)?.value?.trim();
    if (existing && existing.length >= 16 && existing.length <= 128) {
        return existing;
    }
    return null;
}

export function attachVoterCookie(response: NextResponse, token: string): void {
    response.cookies.set(VOTER_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: ONE_YEAR_SECONDS,
    });
}
