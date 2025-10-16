import type mongoose from "mongoose"
import { Schema, model, models } from "mongoose"

export type InvoiceStatus = "pending" | "accepted" | "rejected"

export interface IInvoiceStatusLog {
  byUser: mongoose.Types.ObjectId
  byRole: "admin" | "tl"
  status: InvoiceStatus
  note?: string
  at: Date
}

export interface IInvoice {
  _id: mongoose.Types.ObjectId
  invoiceNumber?: string
  quotationId: mongoose.Types.ObjectId
  employeeId: mongoose.Types.ObjectId
  tlId?: mongoose.Types.ObjectId | null
  businessTlId?: mongoose.Types.ObjectId | null
  technicalTlId?: mongoose.Types.ObjectId | null
  clientName: string
  clientPhone?: string
  clientEmail?: string
  clientAddress?: string
  product: string
  subject?: string
  dueDate?: Date
  amount: number
  originalAmount: number
  negotiatedAmount: number
  currentStatus: InvoiceStatus
  statusLog: IInvoiceStatusLog[]
  adminAccepted: boolean
  adminDecision: InvoiceStatus
  businessTlDecision: InvoiceStatus
  technicalTlDecision: InvoiceStatus
  paymentReported: boolean
  paymentMethod?: string
  paymentAmount?: number
  paymentAt?: Date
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
  emailSent?: boolean
}

const InvoiceStatusLogSchema = new Schema<IInvoiceStatusLog>(
  {
    byUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    byRole: { type: String, enum: ["admin", "tl"], required: true },
    status: { type: String, enum: ["pending", "accepted", "rejected"], required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String },
    quotationId: { type: Schema.Types.ObjectId, ref: "Quotation", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    businessTlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    technicalTlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    clientName: { type: String, required: true },
    clientPhone: String,
    clientEmail: String,
    clientAddress: String,
    product: { type: String, required: true },
    subject: { type: String },
    dueDate: { type: Date },
    amount: { type: Number, required: true },
    originalAmount: { type: Number, required: true },
    negotiatedAmount: { type: Number, required: true },
    currency: { type: String, default: "USD" },
    lineItems: [{
      name: { type: String, required: true },
      description: { type: String },
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: { type: Number, required: true, min: 0 },
      amount: { type: Number, required: true, min: 0 },
    }],
    currentStatus: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    statusLog: { type: [InvoiceStatusLogSchema], default: [] },
    adminAccepted: { type: Boolean, default: false },
    adminDecision: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    businessTlDecision: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    technicalTlDecision: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    paymentReported: { type: Boolean, default: false },
    paymentMethod: String,
    paymentAmount: Number,
    paymentAt: Date,
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true },
)

// Clear existing model to ensure schema updates are picked up
if (models.Invoice) {
  delete models.Invoice
}

export const InvoiceModel = model<IInvoice>("Invoice", InvoiceSchema)
