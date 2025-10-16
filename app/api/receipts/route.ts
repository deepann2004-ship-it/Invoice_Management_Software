import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { ReceiptModel } from "@/lib/models/Receipt"
import { InvoiceModel } from "@/lib/models/Invoice"
import { UserModel } from "@/lib/models/User"
import { TeamModel } from "@/lib/models/Team"

async function generateReceiptNumber(): Promise<string> {
  while (true) {
    const candidate = `REC${Math.floor(100000 + Math.random() * 900000)}`
    const exists = await ReceiptModel.exists({ receiptNumber: candidate })
    if (!exists) return candidate
  }
}

export async function GET(req: NextRequest) {
  const gate = await requireRole(req, ["employee", "tl", "admin"])
  if ("error" in gate) return gate.error
  await connectDB()

  try {
    let receipts
    const invoicePopulateConfig = {
      path: 'invoiceId',
      select: 'clientName clientPhone clientEmail clientAddress amount paymentMethod paymentAmount invoiceNumber employeeId lineItems currency quotationId businessTlId technicalTlId',
      populate: [
        {
          path: 'employeeId',
          select: 'name email',
          model: 'User'
        },
        {
          path: 'quotationId',
          select: 'currency',
          model: 'Quotation'
        },
        {
          path: 'businessTlId',
          select: 'name department',
          model: 'User'
        },
        {
          path: 'technicalTlId',
          select: 'name department',
          model: 'User'
        }
      ]
    }
    const baseQuery = ReceiptModel.find()
      .populate(invoicePopulateConfig)
      .populate("issuedBy", "name email")
      .populate("approvedBy", "name email")
      .sort({ issuedAt: -1 })
      .lean()

    if (gate.user!.role === "admin") {
      // Admin can see all receipts
      receipts = await baseQuery.exec()
    } else if (gate.user!.role === "tl") {
      const team = await TeamModel.findOne({
        $or: [{ businessTlId: gate.user!._id }, { technicalTlId: gate.user!._id }],
      })
        .lean()
        .exec()

      let teamMemberIds: any[] = [gate.user!._id]

      if (team) {
        const extraIds = [
          (team as any).businessTlId,
          (team as any).technicalTlId,
          ...(((team as any).memberIds as any[]) || []),
        ].filter(Boolean)
        teamMemberIds = Array.from(new Set([...teamMemberIds, ...extraIds]))
      }

      console.log(`TL ${gate.user!._id} viewing receipts for team members:`, teamMemberIds.map((id) => id.toString()))
      
      // Get all receipts issued by team members (including TL)
      receipts = await ReceiptModel.find({
        issuedBy: { $in: teamMemberIds }
      })
      .populate(invoicePopulateConfig)
      .populate("issuedBy", "name email")
      .populate("approvedBy", "name email")
      .sort({ issuedAt: -1 })
      .lean()
      .exec()
      
      console.log(`Found ${receipts.length} receipts for TL's team`)
    } else {
      // Employee can see their own receipts
      receipts = await ReceiptModel.find({ issuedBy: gate.user!._id })
        .populate(invoicePopulateConfig)
        .populate("issuedBy", "name email")
        .populate("approvedBy", "name email")
        .sort({ issuedAt: -1 })
        .lean()
        .exec()
    }

    const normalizedReceipts = receipts.map((receipt: any) => {
      const invoice = receipt.invoiceId || {}
      const businessTlDoc = invoice.businessTl || invoice.businessTlId
      const technicalTlDoc = invoice.technicalTl || invoice.technicalTlId

      const businessTl = businessTlDoc
        ? {
            _id: businessTlDoc._id,
            name: businessTlDoc.name,
            department: businessTlDoc.department,
          }
        : null

      const technicalTl = technicalTlDoc
        ? {
            _id: technicalTlDoc._id,
            name: technicalTlDoc.name,
            department: technicalTlDoc.department,
          }
        : null

      return {
        ...receipt,
        businessTl,
        technicalTl,
        invoiceId: invoice
          ? {
              ...invoice,
              businessTl,
              technicalTl,
            }
          : invoice,
      }
    })

    return NextResponse.json({ receipts: normalizedReceipts })
  } catch (error) {
    console.error("Error fetching receipts:", error)
    return NextResponse.json({ error: "Failed to fetch receipts" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const gate = await requireRole(req, ["employee", "tl", "admin"]) // Allow employee/tl to raise
  if ("error" in gate) return gate.error
  await connectDB()

  try {
    const { invoiceId } = await req.json()
    
    // Check if invoice exists and belongs to the user
    const invoice = await InvoiceModel.findById(invoiceId).lean().exec()
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
    }

    // Check if payment was reported
    if (!invoice.paymentReported) {
      return NextResponse.json({ error: "Payment not reported for this invoice" }, { status: 400 })
    }

    const existingReceipt = await ReceiptModel.findOne({ invoiceId }).exec()
    if (existingReceipt) {
      return NextResponse.json({ error: "Receipt already exists for this invoice" }, { status: 400 })
    }

    const receiptNumber = await generateReceiptNumber()

    // Get the full invoice with populated quotation to ensure we have the correct currency
    const fullInvoice = await InvoiceModel.findById(invoiceId)
      .populate('quotationId', 'currency')
      .lean()
      .exec()
    
    // Determine the currency with fallback chain: receipt -> invoice -> quotation -> USD
    const finalCurrency = invoice.currency || 
                         (fullInvoice?.quotationId as any)?.currency || 
                         'USD'

    const receipt = await ReceiptModel.create({
      receiptNumber,
      invoiceId,
      issuedBy: gate.user!._id as any,
      issuedAt: new Date(),
      status: "pending", // New receipts start as pending
      currentStatus: "pending",
      paymentMethod: invoice.paymentMethod, // Store payment method from invoice
      paymentAmount: invoice.paymentAmount, // Store payment amount from invoice
      currency: finalCurrency, // Use the determined currency
      tlApproved: false,
      adminApproved: false,
      statusLog: [],
      paymentHistory: [{
        paymentMethod: invoice.paymentMethod || "Cash",
        paymentAmount: invoice.paymentAmount || 0,
        paidAt: new Date(),
        paidBy: gate.user!._id as any,
      }],
    })

    return NextResponse.json({ receipt }, { status: 201 })
  } catch (error) {
    console.error("Error creating receipt:", error)
    return NextResponse.json({ error: "Failed to create receipt" }, { status: 500 })
  }
}