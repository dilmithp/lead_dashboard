import { NextResponse } from "next/server";
import { findBusinessLeadsStream } from "@/lib/pipet";
import { db } from "@/lib/db";
import { branches } from "@/lib/schema";

// We set max duration to allow long-running streams on Vercel/NextJS if needed
export const maxDuration = 300; 

export async function POST(request: Request) {
  try {
    const { businessType, location } = await request.json();

    if (!location) {
      return NextResponse.json(
        { error: "Location is required" },
        { status: 400 }
      );
    }

    // 1. Fetch existing leads from the DB to cross-reference
    const existingLeads = await db.select({
      placeId: branches.placeId,
      id: branches.id,
      assignedAgentId: branches.assignedAgentId
    }).from(branches);
    
    // Create a fast lookup map
    const dbLookup = new Map(existingLeads.map(l => [l.placeId, l]));

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          await findBusinessLeadsStream(businessType || "", location, (msg) => {
            // Apply db cross-reference if we are sending the final done data
            if (msg.type === "done" && msg.data && msg.data.leads) {
               msg.data.leads = msg.data.leads.map((lead: any) => {
                 const existing = dbLookup.get(lead.placeId);
                 if (existing) {
                   return {
                     ...lead,
                     dbId: existing.id,
                     assignedAgentId: existing.assignedAgentId
                   };
                 }
                 return lead;
               });
            }

            const data = JSON.stringify(msg) + "\n";
            controller.enqueue(encoder.encode(data));
          });
          controller.close();
        } catch (err: any) {
          const errorMsg = JSON.stringify({ type: "error", message: err.message }) + "\n";
          controller.enqueue(encoder.encode(errorMsg));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (error: any) {
    console.error("Search API error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
