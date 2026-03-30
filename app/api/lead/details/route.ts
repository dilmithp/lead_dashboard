import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { branches } from "@/lib/schema";
import { eq } from "drizzle-orm";

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const PLACE_DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const placeId = searchParams.get("placeId");

    if (!placeId) {
      return NextResponse.json(
        { error: "placeId is required" },
        { status: 400 }
      );
    }

    if (!API_KEY) {
      return NextResponse.json(
        { error: "GOOGLE_PLACES_API_KEY is missing" },
        { status: 500 }
      );
    }

    // 1. Fetch complete data from Google Places Details API
    const url = `${PLACE_DETAILS_URL}?place_id=${encodeURIComponent(placeId)}&key=${API_KEY}`;
    const gRes = await fetch(url);
    const gData = await gRes.json();

    if (gData.status !== "OK") {
      return NextResponse.json(
        { error: "Failed to fetch details from Google Places", details: gData.error_message },
        { status: 404 }
      );
    }

    const googleResult = gData.result;

    // 2. Fetch assignment status from local DB
    const existingDbLead = await db
      .select({
        id: branches.id,
        assignedAgentId: branches.assignedAgentId,
      })
      .from(branches)
      .where(eq(branches.placeId, placeId))
      .limit(1);

    const dbRecord = existingDbLead.length > 0 ? existingDbLead[0] : null;

    // Assemble final aggregated response
    return NextResponse.json({
      success: true,
      googleData: googleResult,
      dbData: dbRecord,
    });
  } catch (error: any) {
    console.error("Lead details API error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch lead details" },
      { status: 500 }
    );
  }
}
