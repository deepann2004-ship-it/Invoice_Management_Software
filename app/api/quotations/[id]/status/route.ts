import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { QuotationModel, type WorkflowStatus } from "@/lib/models/Quotation"

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireRole(req, ["tl", "admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const { status, note } = await req.json()
  if (!["accepted", "rejected", "pending"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 })
  }
  const normalizedStatus = status as WorkflowStatus
  const { id } = await ctx.params
  const q = await QuotationModel.findById(id).exec()
  if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 })
  const userId = String(gate.user!._id)
  
  // Allow both TL and admin to make independent decisions

  // Add to status log
  q.statusLog.push({
    byUser: gate.user!._id as any,
    byRole: gate.user!.role as "tl" | "admin",
    status: normalizedStatus,
    note,
    at: new Date(),
  })

  // Update status based on role - both TL and admin can make independent decisions
  if (gate.user!.role === "admin") {
    q.adminDecision = normalizedStatus
    q.adminAccepted = normalizedStatus === "accepted"
  } else if (gate.user!.role === "tl") {
    const matchesBusinessTl = q.businessTlId && String(q.businessTlId) === userId
    const matchesTechnicalTl = q.technicalTlId && String(q.technicalTlId) === userId

    if (!matchesBusinessTl && !matchesTechnicalTl) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (matchesBusinessTl) {
      q.businessTlDecision = normalizedStatus
    }

    if (matchesTechnicalTl) {
      q.technicalTlDecision = normalizedStatus
    }
  }

  // Update current status based on decisions
  const decisions: WorkflowStatus[] = []
  decisions.push(q.adminDecision ?? (q.adminAccepted ? "accepted" : "pending"))
  if (q.businessTlId) {
    decisions.push(q.businessTlDecision ?? "pending")
  }
  if (q.technicalTlId) {
    decisions.push(q.technicalTlDecision ?? "pending")
  }

  if (decisions.includes("rejected")) {
    q.currentStatus = "rejected"
  } else if (decisions.length > 0 && decisions.every((d) => d === "accepted")) {
    q.currentStatus = "accepted"
  } else {
    q.currentStatus = "pending"
  }
  await q.save()
  return NextResponse.json({ quotation: q })
}
