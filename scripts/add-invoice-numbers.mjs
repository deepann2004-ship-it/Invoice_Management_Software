import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Load .env.local file
dotenv.config({ path: join(__dirname, '..', '.env.local') })

const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI is not defined in environment variables')
  console.error('Make sure .env.local file exists with MONGODB_URI')
  process.exit(1)
}

// Define Invoice Schema
const InvoiceSchema = new mongoose.Schema({
  invoiceNumber: String,
  quotationId: mongoose.Schema.Types.ObjectId,
  employeeId: mongoose.Schema.Types.ObjectId,
  tlId: mongoose.Schema.Types.ObjectId,
  clientName: String,
  product: String,
  subject: String,
  dueDate: Date,
  amount: Number,
  originalAmount: Number,
  negotiatedAmount: Number,
  lineItems: Array,
  currentStatus: String,
  statusLog: Array,
  adminAccepted: Boolean,
  tlAccepted: Boolean,
  paymentReported: Boolean,
  paymentMethod: String,
  paymentAmount: Number,
  paymentAt: Date,
}, { timestamps: true })

const Invoice = mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema)

function generateInvoiceNumber() {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substring(2, 8)
  return `INV-${timestamp}-${random}`.toUpperCase()
}

async function addInvoiceNumbers() {
  try {
    console.log('🔌 Connecting to MongoDB...')
    await mongoose.connect(MONGODB_URI)
    console.log('✅ Connected to MongoDB')

    // Find all invoices without invoice numbers
    const invoicesWithoutNumbers = await Invoice.find({
      $or: [
        { invoiceNumber: { $exists: false } },
        { invoiceNumber: null },
        { invoiceNumber: '' }
      ]
    })

    console.log(`📋 Found ${invoicesWithoutNumbers.length} invoices without invoice numbers`)

    if (invoicesWithoutNumbers.length === 0) {
      console.log('✅ All invoices already have invoice numbers!')
      await mongoose.connection.close()
      return
    }

    let updated = 0
    for (const invoice of invoicesWithoutNumbers) {
      invoice.invoiceNumber = generateInvoiceNumber()
      await invoice.save()
      updated++
      console.log(`✅ Updated invoice ${invoice._id} with number: ${invoice.invoiceNumber}`)
    }

    console.log(`\n🎉 Successfully added invoice numbers to ${updated} invoices!`)
    
    await mongoose.connection.close()
    console.log('🔌 Disconnected from MongoDB')
  } catch (error) {
    console.error('❌ Error:', error)
    process.exit(1)
  }
}

addInvoiceNumbers()
