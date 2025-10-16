import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { InvoiceModel } from "@/lib/models/Invoice"
import { ReceiptModel } from "@/lib/models/Receipt"

async function generateReceiptNumber(): Promise<string> {
  while (true) {
    const candidate = `REC${Math.floor(100000 + Math.random() * 900000)}`
    const exists = await ReceiptModel.exists({ receiptNumber: candidate })
    if (!exists) return candidate
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const gate = await requireRole(req, ["employee"])
  if ("error" in gate) return gate.error
  await connectDB()
  
  try {
    const { paymentMethod, paymentAmount } = await req.json()
    
    const inv = await InvoiceModel.findById(params.id).exec()
    if (!inv) return NextResponse.json({ error: "Not found" }, { status: 404 })
    if (String(inv.employeeId) !== String(gate.user!._id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    // Update invoice with payment details
    inv.paymentReported = true
    inv.paymentMethod = paymentMethod
    inv.paymentAmount = paymentAmount
    inv.paymentAt = new Date()
    await inv.save()
    
    // Create receipt with payment history
    const receipt = await ReceiptModel.create({
      invoiceId: inv._id,
      issuedBy: gate.user!._id as any,
      issuedAt: new Date(),
      receiptNumber: await generateReceiptNumber(),
      status: "pending", // New receipts start as pending
      currentStatus: "pending",
      paymentMethod: paymentMethod,
      paymentAmount: paymentAmount,
      tlApproved: false,
      adminApproved: false,
      statusLog: [],
      paymentHistory: [{
        paymentMethod: paymentMethod,
        paymentAmount: paymentAmount,
        paidAt: new Date(),
        paidBy: gate.user!._id as any,
      }],
    })
    
    return NextResponse.json({ invoice: inv, receipt })
  } catch (error) {
    console.error("Error reporting payment:", error)
    return NextResponse.json({ error: "Failed to report payment" }, { status: 500 })
  }
}
