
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
            "data/india-source/data/generated/subdistricts.json"
        );

        const file = await readFile(filePath, "utf-8");
        const subdistricts = JSON.parse(file);

        const filtered = subdistricts.filter(
            (item: { districtCode: string }) =>
                item.districtCode === districtCode
        );

        return NextResponse.json({
            success: true,
            count: filtered.length,
            data: filtered,
        });
    } catch (error) {
        console.error("Subdistrict API error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to load subdistricts" },
            { status: 500 }
        );
    }
}
