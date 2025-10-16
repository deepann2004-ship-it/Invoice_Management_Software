import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { InvoiceModel } from "@/lib/models/Invoice"
import { QuotationModel, type IQuotation } from "@/lib/models/Quotation"
import mongoose, { Types } from "mongoose"

async function generateInvoiceNumber(): Promise<string> {
  while (true) {
    const candidate = `INV${Math.floor(100000 + Math.random() * 900000)}`
    const exists = await InvoiceModel.exists({ invoiceNumber: candidate })
    if (!exists) return candidate
  }
}

export async function GET(req: NextRequest) {
  const gate = await requireRole(req, ["admin", "tl", "employee"])
  if ("error" in gate) return gate.error
  await connectDB()
  const user = gate.user!
  let items: any[] = []

  if (user.role === "employee") {
    items = await InvoiceModel.find({ employeeId: user._id })
      .populate('employeeId', 'name')
      .populate('businessTlId', 'name department')
      .populate('technicalTlId', 'name department')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
  } else if (user.role === "tl") {
    items = await InvoiceModel.find({
      $or: [{ tlId: user._id }, { businessTlId: user._id }, { technicalTlId: user._id }],
    })
      .populate('employeeId', 'name')
      .populate('businessTlId', 'name department')
      .populate('technicalTlId', 'name department')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
  } else {
    // admin
    items = await InvoiceModel.find({})
      .populate('employeeId', 'name')
      .populate('businessTlId', 'name department')
      .populate('technicalTlId', 'name department')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
  }

  // Transform the data to include employee name
  const invoices = items.map(item => {
    const logs = Array.isArray(item.statusLog) ? item.statusLog : []
    const latestBusinessLog = logs
      .filter((l: any) => l?.byRole === 'tl' && item.businessTlId && String(l?.byUser) === String(item.businessTlId?._id || item.businessTlId))
      .slice(-1)[0]
    const latestTechnicalLog = logs
      .filter((l: any) => l?.byRole === 'tl' && item.technicalTlId && String(l?.byUser) === String(item.technicalTlId?._id || item.technicalTlId))
      .slice(-1)[0]

    const businessTlDecision = item.businessTlDecision || latestBusinessLog?.status || 'pending'
    const technicalTlDecision = item.technicalTlDecision || latestTechnicalLog?.status || 'pending'

    return {
      ...item,
      employeeName: item.employeeId?.name || 'Unknown',
      businessTlDecision,
      technicalTlDecision,
      businessTl: item.businessTlId ? {
        _id: item.businessTlId._id,
        name: item.businessTlId.name,
        department: item.businessTlId.department,
      } : null,
      technicalTl: item.technicalTlId ? {
        _id: item.technicalTlId._id,
        name: item.technicalTlId.name,
        department: item.technicalTlId.department,
      } : null,
    }
  })
  
  return NextResponse.json({ invoices })
}

export async function POST(req: NextRequest) {
  const gate = await requireRole(req, ["employee"])
  if ("error" in gate) return gate.error
  
  try {
    await connectDB()
    const { 
      quotationId, 
      amount,
      negotiatedAmount,
      originalAmount,
      lineItems = [] 
    } = await req.json()
    
    const q = await QuotationModel.findById(quotationId).lean<IQuotation>().exec()
    if (!q) {
      return NextResponse.json(
        { error: "Quotation not found" }, 
        { status: 404 }
      )
    }
    
    if (!q.adminAccepted) {
      return NextResponse.json(
        { error: "Quotation not accepted by admin" }, 
        { status: 400 }
      )
    }
    
    // Check if invoice already exists for this quotation
    const existingInvoice = await InvoiceModel.findOne({ quotationId })
    if (existingInvoice) {
      return NextResponse.json(
        { error: "An invoice already exists for this quotation" },
        { status: 400 }
      )
    }
    
    const invoiceNumber = await generateInvoiceNumber()

    const inv = await InvoiceModel.create({
      invoiceNumber,
      quotationId: new Types.ObjectId(quotationId),
      employeeId: new Types.ObjectId(gate.user!._id),
      tlId: q.tlId ? new Types.ObjectId(q.tlId) : null,
      businessTlId: q.businessTlId ? new Types.ObjectId(q.businessTlId) : null,
      technicalTlId: q.technicalTlId ? new Types.ObjectId(q.technicalTlId) : null,
      clientName: q.clientName,
      clientPhone: q.clientPhone,
      clientEmail: q.clientEmail,
      clientAddress: q.clientAddress,
      product: q.product,
      subject: q.subject,
      dueDate: q.dueDate,
      amount,
      originalAmount,
      negotiatedAmount,
      currency: q.currency || "USD",
      // Use edited line items from request if provided; otherwise fallback to quotation's line items
      lineItems: (Array.isArray(lineItems) && lineItems.length > 0 ? lineItems : (q.lineItems || [])).map((item: any) => ({
        name: item.name || item.description,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount: item.amount,
      })),
      currentStatus: "pending",
      statusLog: [{
        byUser: new Types.ObjectId(gate.user!._id),
        byRole: 'tl', // Using 'tl' as the default role for employees
        status: 'pending',
        note: 'Invoice created from quotation',
        at: new Date()
      }],
      paymentReported: false,
    })
    
    return NextResponse.json({ invoice: inv }, { status: 201 })
  } catch (error) {
    console.error('Error creating invoice:', error)
    return NextResponse.json(
      { error: 'Failed to create invoice' },
      { status: 500 }
    )
  }
}
