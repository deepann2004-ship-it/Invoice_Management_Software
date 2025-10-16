import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { QuotationModel } from "@/lib/models/Quotation"

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const gate = await requireRole(req, ["employee", "admin", "tl"])
  if ("error" in gate) return gate.error
  
  await connectDB()
  
  try {
    const quotationId = params.id
    const userId = gate.user!._id
    const userRole = gate.user!.role
    
    // Find the quotation first to check permissions
    const quotation = await QuotationModel.findById(quotationId).exec()
    
    if (!quotation) {
      return NextResponse.json(
        { error: "Quotation not found" },
        { status: 404 }
      )
    }
    
    // Check if the user has permission to delete this quotation
    const isOwner = quotation.employeeId.toString() === userId.toString()
    const isAdmin = userRole === "admin"
    const isTL = userRole === "tl" && quotation.tlId?.toString() === userId.toString()
    
    if (!isOwner && !isAdmin && !isTL) {
      return NextResponse.json(
        { error: "Not authorized to delete this quotation" },
        { status: 403 }
      )
    }
    
    // Delete the quotation
    await QuotationModel.findByIdAndDelete(quotationId)
    
    return NextResponse.json(
      { message: "Quotation deleted successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error deleting quotation:", error)
    return NextResponse.json(
      { error: "Failed to delete quotation" },
      { status: 500 }
    )
  }
}
