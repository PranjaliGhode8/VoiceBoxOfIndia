import { NextResponse } from "next/server";
import { getCivicDashboardData } from "../../lib/analytics";

export async function GET() {
    try {
        const data = await getCivicDashboardData();
        return NextResponse.json({
            success: true,
            data,
        });
    } catch (error) {
        console.error("GET /api/dashboard error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Unable to load civic dashboard metrics.",
            },
            { status: 500 }
        );
    }
}
