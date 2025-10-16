import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { ReceiptModel } from "@/lib/models/Receipt"
import mongoose from "mongoose"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole(req, ["admin", "tl"]) // Admin and TL can approve/reject
  if ("error" in gate) return gate.error
  await connectDB()

  try {
    const { status, note } = await req.json()
    
    if (!["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 })
    }

    const { id } = await params
    const receipt = await ReceiptModel.findById(id).exec()
    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }

    const userRole = gate.user!.role as "admin" | "tl"
    
    // Initialize statusLog if it doesn't exist (for existing receipts)
    if (!receipt.statusLog) {
      receipt.statusLog = []
    }
    
    // Initialize approval flags if they don't exist
    if (receipt.tlApproved === undefined) {
      receipt.tlApproved = false
    }
    if (receipt.adminApproved === undefined) {
      receipt.adminApproved = false
    }
    
    // Add to status log
    receipt.statusLog.push({
      byUser: new mongoose.Types.ObjectId(gate.user!._id),
      byRole: userRole,
      status: status as "pending" | "approved" | "rejected",
      note,
      at: new Date()
    })

    // Update approval flags based on role
    if (status === "approved") {
      if (userRole === "tl") {
        console.log('Setting tlApproved to true')
        receipt.tlApproved = true
      } else if (userRole === "admin") {
        console.log('Setting adminApproved to true')
        receipt.adminApproved = true
      }
    } else if (status === "rejected") {
      // Rejection by either role sets overall status to rejected
      receipt.currentStatus = "rejected"
      receipt.status = "rejected"
    }

    console.log('Before save:', {
      tlApproved: receipt.tlApproved,
      adminApproved: receipt.adminApproved,
      status: receipt.status
    })

    // Update overall status - both TL and Admin must approve
    if (receipt.tlApproved && receipt.adminApproved) {
      receipt.currentStatus = "approved"
      receipt.status = "approved"
      receipt.approvedBy = new mongoose.Types.ObjectId(gate.user!._id)
      receipt.approvedAt = new Date()
    }

    const savedReceipt = await receipt.save()
    console.log('After save:', {
      tlApproved: savedReceipt.tlApproved,
      adminApproved: savedReceipt.adminApproved,
      status: savedReceipt.status
    })
    
    return NextResponse.json({ receipt: savedReceipt })
  } catch (error) {
    console.error("Error updating receipt status:", error)
    return NextResponse.json({ error: "Failed to update receipt status" }, { status: 500 })
  }
}
