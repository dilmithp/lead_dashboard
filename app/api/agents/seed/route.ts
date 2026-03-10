import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { agents } from "@/lib/schema";

const DUMMY_AGENTS = [
  // Colombo Branch
  { name: "Kasun Perera", tp: "0711234567", branch: "Colombo", agentCode: "COL-001" },
  { name: "Saman Kumara", tp: "0777654321", branch: "Colombo", agentCode: "COL-002" },
  { name: "Nimali Silva", tp: "0729876543", branch: "Colombo", agentCode: "COL-003" },
  
  // Bambalapitiya Branch
  { name: "Nuwan Jayasinghe", tp: "0765432198", branch: "Bambalapitiya", agentCode: "BAM-001" },
  { name: "Dilrukshi Fernando", tp: "0701122334", branch: "Bambalapitiya", agentCode: "BAM-002" },
  { name: "Kamal Rathnayake", tp: "0719988776", branch: "Bambalapitiya", agentCode: "BAM-003" },

  // Galle Branch
  { name: "Chaminda Karunaratne", tp: "0788765432", branch: "Galle", agentCode: "GAL-001" },
  { name: "Ruwanthi de Silva", tp: "0771122334", branch: "Galle", agentCode: "GAL-002" },

  // Kandy Branch
  { name: "Asanka Bandara", tp: "0712345678", branch: "Kandy", agentCode: "KAN-001" },
  { name: "Chathurika Senanayake", tp: "0769876543", branch: "Kandy", agentCode: "KAN-002" },

  // Nugegoda Branch
  { name: "Thilina Wijesinghe", tp: "0751234567", branch: "Nugegoda", agentCode: "NUG-001" },
  { name: "Sewwandi Peiris", tp: "0789876543", branch: "Nugegoda", agentCode: "NUG-002" },
  { name: "Janaka Munasinghe", tp: "0774455667", branch: "Nugegoda", agentCode: "NUG-003" },

  // Kurunegala Branch
  { name: "Roshan Herath", tp: "0721122334", branch: "Kurunegala", agentCode: "KUR-001" },
  { name: "Ayesha Dissanayake", tp: "0768877665", branch: "Kurunegala", agentCode: "KUR-002" },

  // Jaffna Branch
  { name: "Subashini Navaratnam", tp: "0715566778", branch: "Jaffna", agentCode: "JAF-001" },
  { name: "Suresh Krishnan", tp: "0773344556", branch: "Jaffna", agentCode: "JAF-002" }
];

export async function GET() {
  try {
    // Optionally delete existing to start fresh (for demo purposes)
    await db.delete(agents);

    // Insert dummy data
    await db.insert(agents).values(DUMMY_AGENTS);

    return NextResponse.json({ success: true, message: "Successfully seeded dummy agents!" });
  } catch (error: any) {
    console.error("Agent seed error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to seed agents" },
      { status: 500 }
    );
  }
}
