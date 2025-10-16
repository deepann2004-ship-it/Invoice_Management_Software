import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { InvoiceModel, type InvoiceStatus } from "@/lib/models/Invoice"

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireRole(req, ["tl", "admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const { status, note } = await req.json()
  if (!["accepted", "rejected", "pending"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 })
  }
  const normalizedStatus = status as InvoiceStatus
  const { id } = await ctx.params
  const inv = await InvoiceModel.findById(id).exec()
  if (!inv) return NextResponse.json({ error: "Not found" }, { status: 404 })
  const userId = String(gate.user!._id)
  
  // Add to status log
  inv.statusLog.push({
    byUser: gate.user!._id as any,
    byRole: gate.user!.role as "tl" | "admin",
    status: normalizedStatus,
    note,
    at: new Date(),
  })

  // Update status based on role
  if (gate.user!.role === "admin") {
    inv.adminDecision = normalizedStatus
    inv.adminAccepted = normalizedStatus === "accepted"
  } else if (gate.user!.role === "tl") {
    const matchesBusinessTl = inv.businessTlId && String(inv.businessTlId) === userId
    const matchesTechnicalTl = inv.technicalTlId && String(inv.technicalTlId) === userId

    if (!matchesBusinessTl && !matchesTechnicalTl) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (matchesBusinessTl) {
      inv.businessTlDecision = normalizedStatus
    }

    if (matchesTechnicalTl) {
      inv.technicalTlDecision = normalizedStatus
    }
  }

  // Update current status based on both approvals
  const decisions: InvoiceStatus[] = []
  decisions.push(inv.adminDecision ?? (inv.adminAccepted ? "accepted" : "pending"))
  if (inv.businessTlId) {
    decisions.push(inv.businessTlDecision ?? "pending")
  }
  if (inv.technicalTlId) {
    decisions.push(inv.technicalTlDecision ?? "pending")
  }

  if (decisions.includes("rejected")) {
    inv.currentStatus = "rejected"
  } else if (decisions.length > 0 && decisions.every((d) => d === "accepted")) {
    inv.currentStatus = "accepted"
  } else {
    inv.currentStatus = "pending"
  }
  
  await inv.save()
  return NextResponse.json({ invoice: inv })
}
