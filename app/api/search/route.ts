import { NextResponse } from "next/server";
import { findBusinessLeadsStream } from "@/lib/pipet";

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

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          await findBusinessLeadsStream(businessType || "", location, (msg) => {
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
