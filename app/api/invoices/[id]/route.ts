import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { InvoiceModel } from "@/lib/models/Invoice"

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const gate = await requireRole(req, ["employee", "admin", "tl"])
  if ("error" in gate) return gate.error
  
  await connectDB()
  
  try {
    const invoiceId = params.id
    const userId = gate.user!._id
    const userRole = gate.user!.role
    
    // Find the invoice first to check permissions and payment status
    const invoice = await InvoiceModel.findById(invoiceId).exec()
    
    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      )
    }
    
    // Check if payment has already been reported
    if (invoice.paymentReported) {
      return NextResponse.json(
        { error: "Cannot delete invoice - payment has already been reported" },
        { status: 400 }
      )
    }
    
    // Check if the user has permission to delete this invoice
    const isOwner = invoice.employeeId.toString() === userId.toString()
    const isAdmin = userRole === "admin"
    const isTL = userRole === "tl" && invoice.tlId?.toString() === userId.toString()
    
    if (!isOwner && !isAdmin && !isTL) {
      return NextResponse.json(
        { error: "Not authorized to delete this invoice" },
        { status: 403 }
      )
    }
    
    // Delete the invoice
    await InvoiceModel.findByIdAndDelete(invoiceId)
    
    return NextResponse.json(
      { message: "Invoice deleted successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error deleting invoice:", error)
    return NextResponse.json(
      { error: "Failed to delete invoice" },
      { status: 500 }
    )
  }
}
