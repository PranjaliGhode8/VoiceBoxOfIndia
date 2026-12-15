
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

//export const runtime = "nodejs";

export async function GET() {
    try {
        const filePath = path.join(
            process.cwd(),
            "data/india-source/data/generated/states.json"
        );

        const file = await readFile(filePath, "utf-8");
        const states = JSON.parse(file);

        return NextResponse.json({
            success: true,
            count: states.length,
            data: states,
        });
    } catch (error) {
        console.error("States API error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to load states" },
            { status: 500 }
        );
    }
}
