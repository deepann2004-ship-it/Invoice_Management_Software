import type mongoose from "mongoose"
import { Schema, model, models } from "mongoose"

export type WorkflowStatus = "pending" | "accepted" | "rejected"

export interface IStatusLog {
  byUser: mongoose.Types.ObjectId
  byRole: "admin" | "tl"
  status: WorkflowStatus
  note?: string
  at: Date
}

export interface IQuotation {
  _id: mongoose.Types.ObjectId
  quotationNumber: string
  employeeId: mongoose.Types.ObjectId
  tlId?: mongoose.Types.ObjectId | null
  businessTlId?: mongoose.Types.ObjectId | null
  technicalTlId?: mongoose.Types.ObjectId | null
  clientName: string
  clientPhone?: string
  clientEmail?: string
  clientAddress?: string
  subject?: string
  dueDate?: Date
  product: string
  amount: number
  note?: string
  currentStatus: WorkflowStatus
  statusLog: IStatusLog[]
  adminAccepted: boolean
  adminDecision: WorkflowStatus
  businessTlDecision: WorkflowStatus
  technicalTlDecision: WorkflowStatus
  createdAt: Date
  updatedAt: Date
  currency?: string
  lineItems?: Array<{
    name: string
    description: string
    quantity: number
    unitPrice: number
    amount: number
  }>
  discount?: number
  taxRate?: number
  terms?: string
  emailSent?: boolean
}

const StatusLogSchema = new Schema<IStatusLog>(
  {
    byUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    byRole: { type: String, enum: ["admin", "tl"], required: true },
    status: { type: String, enum: ["pending", "accepted", "rejected"], required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const QuotationSchema = new Schema<IQuotation>(
  {
    quotationNumber: { type: String, required: true, unique: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    businessTlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    technicalTlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    clientName: { type: String, required: true },
    clientPhone: String,
    clientEmail: String,
    clientAddress: String,
    subject: String,
    dueDate: Date,
    product: { type: String, required: true },
    amount: { type: Number, required: true },
    note: String,
    currentStatus: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    statusLog: { type: [StatusLogSchema], default: [] },
    adminAccepted: { type: Boolean, default: false },
    adminDecision: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    businessTlDecision: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    technicalTlDecision: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    currency: { type: String, default: "USD" },
    lineItems: [{
      name: { type: String, required: true },
      description: { type: String },
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: { type: Number, required: true, min: 0 },
      amount: { type: Number, required: true, min: 0 }
    }],
    discount: { type: Number, default: 0 },
    taxRate: { type: Number, default: 0 },
    terms: String,
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true },
)

// Clear existing model to ensure schema updates are picked up
if (models.Quotation) {
  delete models.Quotation
}

export const QuotationModel = model<IQuotation>("Quotation", QuotationSchema)
