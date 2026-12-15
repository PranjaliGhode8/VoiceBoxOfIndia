import { NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";

export async function GET() {
    let databaseStatus: "connected" | "error" = "error";
    let aiStatus: "online" | "offline" = "offline";

    try {
        await prisma.$queryRaw`SELECT 1`;
        databaseStatus = "connected";
    } catch {
        databaseStatus = "error";
    }

    const ollamaUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");

    try {
        const res = await fetch(`${ollamaUrl}/api/tags`, {
            signal: AbortSignal.timeout(2_000),
        });
        if (res.ok) {
            aiStatus = "online";
        }
    } catch {
        aiStatus = "offline";
    }

    const healthy = databaseStatus === "connected";

    return NextResponse.json(
        {
            status: healthy ? "ok" : "degraded",
            database: databaseStatus,
            ai: aiStatus,
            timestamp: new Date().toISOString(),
        },
        { status: healthy ? 200 : 503 }
    );
}
