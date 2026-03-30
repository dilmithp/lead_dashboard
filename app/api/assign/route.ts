import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { branches } from "@/lib/schema";
import { eq } from "drizzle-orm";

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const PLACE_DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json";

export async function POST(req: Request) {
  try {
    const { lead, assignedAgentId } = await req.json();

    if (!lead || !lead.placeId) {
      return NextResponse.json({ error: "Invalid lead provided" }, { status: 400 });
    }

    // Attempt to enrich the lead from Google Places Details API
    let enrichedData = {};
    let fullRawData = null;

    if (API_KEY) {
      const url = `${PLACE_DETAILS_URL}?place_id=${lead.placeId}&key=${API_KEY}`;
      const gRes = await fetch(url);
      const gData = await gRes.json();
      
      if (gData.status === "OK") {
        const place = gData.result;
        fullRawData = place; // capturing entire raw response

        const openNow = place.opening_hours?.open_now;
        const hours = openNow === true ? "Open now" : openNow === false ? "Closed now" : "";

        enrichedData = {
          phone: place.formatted_phone_number || "",
          website: place.website || "",
          hours: place.opening_hours?.weekday_text?.join("\n") || hours,
          rating: place.rating ? String(place.rating) : lead.rating || "",
          address: place.formatted_address || lead.address || "",
          mapsUrl: place.url || lead.mapsUrl || "",
          lat: place.geometry?.location?.lat ? String(place.geometry.location.lat) : undefined,
          lng: place.geometry?.location?.lng ? String(place.geometry.location.lng) : undefined,
        };
      }
    }

    const mergedLead = { ...lead, ...enrichedData };
    
    // Save to database
    // Drizzle upsert using placeId as conflict target
    const result = await db.insert(branches).values({
      placeId: mergedLead.placeId,
      name: mergedLead.name,
      company: mergedLead.types?.[0] || mergedLead.name,
      location: mergedLead.address || "Unknown Location",
      address: mergedLead.address,
      phone: mergedLead.phone,
      rating: mergedLead.rating,
      hours: mergedLead.hours,
      website: mergedLead.website,
      mapsUrl: mergedLead.mapsUrl,
      lat: mergedLead.lat || null,
      lng: mergedLead.lng || null,
      raw: fullRawData ? JSON.stringify(fullRawData) : null,
      assignedAgentId: assignedAgentId || null
    }).onConflictDoUpdate({
      target: branches.placeId,
      set: {
        assignedAgentId: assignedAgentId || null,
        raw: fullRawData ? JSON.stringify(fullRawData) : undefined,
        lat: mergedLead.lat ? String(mergedLead.lat) : undefined,
        lng: mergedLead.lng ? String(mergedLead.lng) : undefined,
      }
    }).returning();

    return NextResponse.json({ success: true, dbLead: result[0], details: enrichedData });
  } catch (error: any) {
    console.error("Assign API error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to assign lead" },
      { status: 500 }
    );
  }
}
