import { NextResponse } from "next/server";
import {
    ADMIN_COOKIE_NAME,
    ADMIN_COOKIE_OPTIONS,
    createAdminSessionToken,
    isAdminConfigured,
    verifyAdminPassword,
} from "../../../lib/admin-auth";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

export async function POST(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "admin-login"),
        10,
        5 * 60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many login attempts. Please wait a few minutes.",
            },
            { status: 429 }
        );
    }

    if (!isAdminConfigured()) {
        return NextResponse.json(
            {
                success: false,
                message:
                    "Admin authentication is not configured on this server.",
            },
            { status: 503 }
        );
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid JSON request body." },
            { status: 400 }
        );
    }

    const password =
        body &&
        typeof body === "object" &&
        "password" in body &&
        typeof (body as { password: unknown }).password === "string"
            ? (body as { password: string }).password
            : "";

    if (!verifyAdminPassword(password)) {
        return NextResponse.json(
            { success: false, message: "Invalid admin credentials." },
            { status: 401 }
        );
    }

    const token = createAdminSessionToken();
    if (!token) {
        return NextResponse.json(
            { success: false, message: "Unable to create admin session." },
            { status: 500 }
        );
    }

    const response = NextResponse.json({
        success: true,
        message: "Signed in successfully.",
    });

    response.cookies.set(ADMIN_COOKIE_NAME, token, ADMIN_COOKIE_OPTIONS);
    return response;
}
