import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { branches } from "@/lib/schema";

export async function POST(request: Request) {
    try {
        const { leads, businessType, location } = await request.json();

        if (!leads || !Array.isArray(leads) || leads.length === 0) {
            return NextResponse.json(
                { error: "No leads provided to export" },
                { status: 400 }
            );
        }

        // Prepare values for batch insert
        const values = leads.map((r: any) => ({
            placeId: r.placeId,
            name: r.name,
            company: businessType || "Grid Search",
            location: location || "Custom Grid",
            address: r.address,
            phone: r.phone,
            rating: r.rating,
            hours: r.hours,
            website: r.website,
            mapsUrl: r.mapsUrl,
            lat: r.lat || (r.rawData?.geometry?.location?.lat ? String(r.rawData.geometry.location.lat) : null),
            lng: r.lng || (r.rawData?.geometry?.location?.lng ? String(r.rawData.geometry.location.lng) : null),
            raw: JSON.stringify({ types: r.rawTypes, fullGoogleData: r.rawData }),
        }));

        // Batch insert using Drizzle with conflict resolution
        await db.insert(branches)
            .values(values)
            .onConflictDoNothing({ target: branches.placeId });

        return NextResponse.json({ success: true, count: leads.length });
    } catch (error: any) {
        console.error("Export DB error:", error);
        return NextResponse.json(
            { error: error.message || "Internal Server Error" },
            { status: 500 }
        );
    }
}
