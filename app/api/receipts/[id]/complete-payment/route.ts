import { NextRequest, NextResponse } from "next/server"
import { ReceiptModel } from "@/lib/models/Receipt"
import { InvoiceModel } from "@/lib/models/Invoice"
import { connectDB } from "@/lib/db"
import { requireRole } from "@/lib/auth"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await requireRole(req, ["employee", "admin", "tl"])
    if ("error" in gate) return gate.error
    
    await connectDB()
    const resolvedParams = await params

    const { paymentMethod, paymentAmount } = await req.json()

    if (!paymentMethod || !paymentAmount || paymentAmount <= 0) {
      return NextResponse.json(
        { error: "Payment method and amount are required" },
        { status: 400 }
      )
    }

    // Find the receipt
    const receipt = await ReceiptModel.findById(resolvedParams.id)
    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }

    // Find the invoice
    const invoice = await InvoiceModel.findById(receipt.invoiceId)
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
    }

    // Initialize payment history if it doesn't exist
    if (!receipt.paymentHistory || receipt.paymentHistory.length === 0) {
      // If payment history is empty, add the initial payment from receipt
      receipt.paymentHistory = [{
        paymentMethod: receipt.paymentMethod || "Cash",
        paymentAmount: receipt.paymentAmount || 0,
        paidAt: receipt.issuedAt || new Date(),
        paidBy: receipt.issuedBy as any,
      }]
      console.log('Initialized payment history with first payment')
    }

    // Add the new payment to history
    receipt.paymentHistory.push({
      paymentMethod,
      paymentAmount,
      paidAt: new Date(),
      paidBy: gate.user!._id as any,
    })

    console.log(`Payment added to history. Total payments: ${receipt.paymentHistory.length}`)

    // Update receipt total payment amount
    const newTotalPayment = (receipt.paymentAmount || 0) + paymentAmount
    receipt.paymentAmount = newTotalPayment
    receipt.paymentMethod = paymentMethod // Update to latest payment method
    receipt.emailSent = false // Require email to be resent after approval
    
    console.log(`Updated total payment: ${newTotalPayment}`)

    // Reset approval status for re-approval
    receipt.tlApproved = false
    receipt.adminApproved = false
    receipt.status = "pending"
    receipt.currentStatus = "pending"

    await receipt.save()

    // Update invoice payment amount
    invoice.paymentAmount = newTotalPayment
    invoice.paymentMethod = paymentMethod
    await invoice.save()

    return NextResponse.json({ 
      success: true, 
      receipt,
      message: "Payment completed successfully. Receipt sent for approval." 
    })
  } catch (error) {
    console.error("Error completing payment:", error)
    return NextResponse.json(
      { error: "Failed to complete payment" },
      { status: 500 }
    )
  }
}
