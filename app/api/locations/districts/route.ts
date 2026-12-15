
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

//export const runtime = "nodejs";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const stateCode = searchParams.get("stateCode");

        if (!stateCode) {
            return NextResponse.json(
                { success: false, message: "State code is required" },
                { status: 400 }
            );
        }

        const filePath = path.join(
            process.cwd(),
            "data/india-source/data/generated/districts.json"
        );

        const file = await readFile(filePath, "utf-8");
        const districts = JSON.parse(file);

        const filteredDistricts = districts.filter(
            (district: { stateCode: string }) =>
                district.stateCode === stateCode
        );

        return NextResponse.json({
            success: true,
            count: filteredDistricts.length,
            data: filteredDistricts,
        });
    } catch (error) {
        console.error("Districts API error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to load districts" },
            { status: 500 }
        );
    }
}
