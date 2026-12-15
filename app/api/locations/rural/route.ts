
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const districtCode = searchParams.get("districtCode");

        if (!districtCode) {
            return NextResponse.json(
                { success: false, message: "District code is required" },
                { status: 400 }
            );
        }

        const filePath = path.join(
            process.cwd(),
            "data/india/maharashtra/local-bodies.json"
        );

        const file = await readFile(filePath, "utf-8");
        const records = JSON.parse(file);

        const filtered = records.filter(
            (item: { districtcode: string; localbodytype: string }) =>
                item.districtcode.trim() === districtCode &&
                item.localbodytype === "G"
        );

        return NextResponse.json({
            success: true,
            count: filtered.length,
            data: filtered,
        });
    } catch (error) {
        console.error("Rural locations API error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to load rural locations" },
            { status: 500 }
        );
    }
}
