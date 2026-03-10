import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { branches, agents } from "@/lib/schema";
import { eq } from "drizzle-orm";

export async function GET() {
    try {
        // Fetch all leads
        const allLeads = await db.select().from(branches).orderBy(branches.createdAt);

        // Fetch all agents
        const allAgents = await db.select().from(agents).orderBy(agents.name);

        return NextResponse.json({
            success: true,
            leads: allLeads,
            agents: allAgents
        });
    } catch (error: any) {
        console.error("Dashboard fetch error:", error);
        return NextResponse.json({ error: "Failed to fetch dashboard data" }, { status: 500 });
    }
}

export async function PATCH(request: Request) {
    try {
        const { leadId, agentId } = await request.json();

        if (!leadId) {
            return NextResponse.json({ error: "Lead ID required" }, { status: 400 });
        }

        // Update lead with the new assigned agent
        await db.update(branches)
            .set({ assignedAgentId: agentId === null ? null : agentId }) // allow null for unassigning
            .where(eq(branches.id, leadId));

        return NextResponse.json({ success: true, message: "Assignment updated successfully" });
    } catch (error: any) {
        console.error("Dashboard assignment error:", error);
        return NextResponse.json({ error: "Failed to update assignment" }, { status: 500 });
    }
}
