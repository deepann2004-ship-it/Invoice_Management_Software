import mongoose, { Schema } from "mongoose"

export type ReceiptStatus = "pending" | "approved" | "rejected"

export interface IReceiptStatusLog {
  byUser: mongoose.Types.ObjectId
  byRole: "admin" | "tl"
  status: ReceiptStatus
  note?: string
  at: Date
}

export interface IPaymentHistory {
  paymentMethod: string
  paymentAmount: number
  paidAt: Date
  paidBy: mongoose.Types.ObjectId
}

export interface IReceipt {
  _id: mongoose.Types.ObjectId
  invoiceId: mongoose.Types.ObjectId
  issuedBy: mongoose.Types.ObjectId
  issuedAt: Date
  receiptNumber: string
  currentStatus: ReceiptStatus
  statusLog: IReceiptStatusLog[]
  adminApproved: boolean
  tlApproved: boolean
  status: ReceiptStatus
  approvedBy?: mongoose.Types.ObjectId
  approvedAt?: Date
  paymentMethod?: string
  paymentAmount?: number
  paymentHistory: IPaymentHistory[]
  businessTlId?: mongoose.Types.ObjectId | null
  technicalTlId?: mongoose.Types.ObjectId | null
  createdAt: Date
  updatedAt: Date
  currency?: string
  emailSent?: boolean
}

const ReceiptStatusLogSchema = new Schema<IReceiptStatusLog>(
  {
    byUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    byRole: { type: String, enum: ["admin", "tl"], required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const PaymentHistorySchema = new Schema<IPaymentHistory>(
  {
    paymentMethod: { type: String, required: true },
    paymentAmount: { type: Number, required: true },
    paidAt: { type: Date, default: Date.now },
    paidBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { _id: false },
)

const ReceiptSchema = new Schema<IReceipt>({
  invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
  issuedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  issuedAt: { type: Date, default: Date.now },
  receiptNumber: { type: String, required: true, unique: true },
  currentStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  statusLog: { type: [ReceiptStatusLogSchema], default: [] },
  adminApproved: { type: Boolean, default: false },
  tlApproved: { type: Boolean, default: false },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
  approvedAt: Date,
  paymentMethod: String,
  paymentAmount: Number,
  paymentHistory: { type: [PaymentHistorySchema], default: [] },
  businessTlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  technicalTlId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  currency: { type: String, default: "USD" },
  emailSent: { type: Boolean, default: false },
}, { timestamps: true })

// Clear existing model to ensure schema updates are picked up
if (mongoose.models.Receipt) {
  delete mongoose.models.Receipt
}

export const ReceiptModel = mongoose.model<IReceipt>("Receipt", ReceiptSchema)