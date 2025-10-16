import { NextRequest, NextResponse } from "next/server"
import { ReceiptModel } from "@/lib/models/Receipt"
import { connectDB } from "@/lib/db"
import { requireRole } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    const gate = await requireRole(req, ["admin"])
    if ("error" in gate) return gate.error
    
    await connectDB()

    // Find all receipts with payment amounts
    const receipts = await ReceiptModel.find({
      paymentAmount: { $gt: 0 }
    })

    let updated = 0
    let details: any[] = []
    
    for (const receipt of receipts) {
      // Initialize paymentHistory if it doesn't exist
      if (!receipt.paymentHistory) {
        receipt.paymentHistory = []
      }

      // Calculate total from payment history
      const historyTotal = receipt.paymentHistory.reduce((sum, p) => sum + (p.paymentAmount || 0), 0)
      const receiptTotal = receipt.paymentAmount || 0

      // If history total doesn't match receipt total, we need to fix it
      if (Math.abs(historyTotal - receiptTotal) > 0.01) {
        // If history is completely empty, add the full amount as initial payment
        if (receipt.paymentHistory.length === 0) {
          receipt.paymentHistory = [{
            paymentMethod: receipt.paymentMethod || "Cash",
            paymentAmount: receiptTotal,
            paidAt: receipt.issuedAt || new Date(),
            paidBy: receipt.issuedBy as any,
          }]
          details.push({
            id: receipt._id,
            action: 'Added initial payment',
            amount: receiptTotal
          })
        } else {
          // History exists but total doesn't match - add missing amount as first payment
          const missingAmount = receiptTotal - historyTotal
          if (missingAmount > 0) {
            receipt.paymentHistory.unshift({
              paymentMethod: receipt.paymentMethod || "Cash",
              paymentAmount: missingAmount,
              paidAt: receipt.issuedAt || new Date(),
              paidBy: receipt.issuedBy as any,
            })
            details.push({
              id: receipt._id,
              action: 'Added missing initial payment',
              amount: missingAmount,
              historyTotal,
              receiptTotal
            })
          }
        }
        
        await receipt.save()
        updated++
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `Migrated ${updated} receipts`,
      updated 
    })
  } catch (error) {
    console.error("Error migrating receipts:", error)
    return NextResponse.json(
      { error: "Failed to migrate receipts" },
      { status: 500 }
    )
  }
}
