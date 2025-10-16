import mongoose from "mongoose"
import dotenv from "dotenv"

dotenv.config({ path: ".env.local" })

const ReceiptSchema = new mongoose.Schema({
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", required: true },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  issuedAt: { type: Date, default: Date.now },
  receiptNumber: { type: String, required: true, unique: true },
  currentStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  statusLog: { type: Array, default: [] },
  adminApproved: { type: Boolean, default: false },
  tlApproved: { type: Boolean, default: false },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  approvedAt: Date,
  paymentMethod: String,
  paymentAmount: Number,
}, { timestamps: true })

const Receipt = mongoose.models.Receipt || mongoose.model("Receipt", ReceiptSchema)

async function migrateReceipts() {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log("Connected to MongoDB")

    // Update all receipts that don't have the new fields
    const result = await Receipt.updateMany(
      {
        $or: [
          { tlApproved: { $exists: false } },
          { adminApproved: { $exists: false } },
          { statusLog: { $exists: false } },
          { currentStatus: { $exists: false } }
        ]
      },
      {
        $set: {
          tlApproved: false,
          adminApproved: false,
          statusLog: [],
          currentStatus: "pending"
        }
      }
    )

    console.log(`Migration complete! Updated ${result.modifiedCount} receipts.`)
    
    // Show all receipts after migration
    const receipts = await Receipt.find().lean()
    console.log(`\nTotal receipts in database: ${receipts.length}`)
    console.log("\nAll receipts after migration:")
    receipts.forEach(r => {
      console.log(`- ${r.receiptNumber}: tlApproved=${r.tlApproved}, adminApproved=${r.adminApproved}, status=${r.status}`)
    })

    await mongoose.disconnect()
    console.log("\nDisconnected from MongoDB")
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

migrateReceipts()
