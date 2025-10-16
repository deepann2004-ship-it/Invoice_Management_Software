import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { QuotationModel } from "@/lib/models/Quotation"
import { UserModel } from "@/lib/models/User"
import { TeamModel } from "@/lib/models/Team"

async function generateQuotationNumber(): Promise<string> {
  while (true) {
    const candidate = `QUO${Math.floor(100000 + Math.random() * 900000)}`
    const exists = await QuotationModel.exists({ quotationNumber: candidate })
    if (!exists) return candidate
  }
}

export async function GET(req: NextRequest) {
  const gate = await requireRole(req, ["admin", "tl", "employee"])
  if ("error" in gate) return gate.error
  await connectDB()
  const user = gate.user!
  const projection = {
    quotationNumber: 1,
    clientName: 1,
    clientPhone: 1,
    clientEmail: 1,
    clientAddress: 1,
    subject: 1,
    dueDate: 1,
    product: 1,
    amount: 1,
    note: 1,
    currentStatus: 1,
    statusLog: 1,
    adminAccepted: 1,
    createdAt: 1,
    updatedAt: 1,
    currency: 1,
    lineItems: 1,
    discount: 1,
    taxRate: 1,
    terms: 1,
    emailSent: 1,
    businessTlId: 1,
    technicalTlId: 1,
  }
  
  let items: any[] = []
  
  if (user.role === "employee") {
    items = await QuotationModel.find({ employeeId: user._id }, projection)
      .populate('employeeId', 'name')
      .populate('businessTlId', 'name department')
      .populate('technicalTlId', 'name department')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
  } else if (user.role === "tl") {
    items = await QuotationModel.find({
      $or: [{ businessTlId: user._id }, { technicalTlId: user._id }, { tlId: user._id }],
    }, projection)
      .populate('employeeId', 'name')
      .populate('businessTlId', 'name department')
      .populate('technicalTlId', 'name department')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
  } else {
    // admin
    items = await QuotationModel.find({}, projection)
      .populate('employeeId', 'name')
      .populate('businessTlId', 'name department')
      .populate('technicalTlId', 'name department')
      .sort({ createdAt: -1 })
      .lean()
      .exec()
  }
  
  // Transform the data to include employee name and derived decisions
  const quotations = items.map(item => {
    const logs = Array.isArray(item.statusLog) ? item.statusLog : []
    const latestAdminLog = logs
      .filter((l: any) => l?.byRole === 'admin' && (l?.status === 'accepted' || l?.status === 'rejected'))
      .slice(-1)[0]
    const latestBusinessLog = logs
      .filter((l: any) => l?.byRole === 'tl' && item.businessTlId && String(l?.byUser) === String(item.businessTlId?._id || item.businessTlId))
      .slice(-1)[0]
    const latestTechnicalLog = logs
      .filter((l: any) => l?.byRole === 'tl' && item.technicalTlId && String(l?.byUser) === String(item.technicalTlId?._id || item.technicalTlId))
      .slice(-1)[0]

    const adminDecision = item.adminDecision || latestAdminLog?.status || (item.adminAccepted ? 'accepted' : 'pending')
    const businessTlDecision = item.businessTlDecision || latestBusinessLog?.status || 'pending'
    const technicalTlDecision = item.technicalTlDecision || latestTechnicalLog?.status || 'pending'

    return {
      ...item,
      employeeName: item.employeeId?.name || 'Unknown',
      adminDecision,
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
  
  return NextResponse.json({ quotations })
}

export async function POST(req: NextRequest) {
  const gate = await requireRole(req, ["employee"])
  if ("error" in gate) return gate.error
  await connectDB()
  const {
    clientName,
    clientPhone,
    clientEmail,
    clientAddress,
    subject,
    dueDate,
    product,
    amount,
    note,
    currency = "USD",
    lineItems,
    discount = 0,
    taxRate = 0,
    terms
  } = await req.json()
  
  const emp = await UserModel.findById(gate.user!._id).lean().exec() as any

  let tlId: any = null
  let businessTlId: any = null
  let technicalTlId: any = null
  if (emp?.teamId) {
    const team = await TeamModel.findById(emp.teamId, { businessTlId: 1, technicalTlId: 1 }).lean().exec() as any
    if (team) {
      businessTlId = team.businessTlId || null
      technicalTlId = team.technicalTlId || null
      const tlCandidates = [technicalTlId, businessTlId].filter(Boolean)
      if (tlCandidates.length > 0) tlId = tlCandidates[0]
    }
  }

  const quotationNumber = await generateQuotationNumber()

  const q = await QuotationModel.create({
    quotationNumber,
    employeeId: gate.user!._id,
    tlId,
    businessTlId,
    technicalTlId,
    clientName,
    clientPhone,
    clientEmail,
    clientAddress,
    subject,
    dueDate: dueDate ? new Date(dueDate) : undefined,
    product,
    amount,
    note,
    currency,
    lineItems,
    discount,
    taxRate,
    terms,
    currentStatus: "pending",
    statusLog: [],
  })
  return NextResponse.json({ quotation: q }, { status: 201 })
}
