import { NextResponse } from "next/server";
import { enrichBranch } from "@/lib/enrich";
import { db } from "@/lib/db";
import { branches } from "@/lib/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const { id, placeId } = await request.json();

    if (!placeId) {
      return NextResponse.json(
        { error: "placeId is required for enrichment" },
        { status: 400 }
      );
    }

    const details = await enrichBranch(placeId);

    if (details) {
      // Best-effort DB update
      if (id) {
        try {
          await db
            .update(branches)
            .set({
              address: details.address || undefined,
              phone: details.phone || undefined,
              website: details.website || undefined,
              hours: details.hours || undefined,
              rating: details.rating || undefined,
              mapsUrl: details.mapsUrl || undefined,
              lat: details.lat || undefined,
              lng: details.lng || undefined,
            })
            .where(eq(branches.id, id));
        } catch (dbError) {
          console.error("DB update error:", dbError);
        }
      }

      return NextResponse.json({ success: true, details });
    } else {
      return NextResponse.json({
        success: false,
        message: "Could not retrieve details from Places API",
      });
    }
  } catch (error: any) {
    console.error("Enrichment error:", error);
    return NextResponse.json(
      { error: error.message || "Enrichment failed" },
      { status: 500 }
    );
  }
}
