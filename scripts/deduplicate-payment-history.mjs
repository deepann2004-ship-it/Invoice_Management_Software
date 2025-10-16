import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Load environment variables
dotenv.config({ path: join(__dirname, '..', '.env.local') })

const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI is not defined in .env.local')
  process.exit(1)
}

// Define Receipt schema
const receiptSchema = new mongoose.Schema({
  receiptNumber: String,
  invoiceId: mongoose.Schema.Types.ObjectId,
  issuedBy: mongoose.Schema.Types.ObjectId,
  issuedAt: Date,
  status: String,
  currentStatus: String,
  paymentMethod: String,
  paymentAmount: Number,
  tlApproved: Boolean,
  adminApproved: Boolean,
  approvedBy: mongoose.Schema.Types.ObjectId,
  approvedAt: Date,
  statusLog: Array,
  paymentHistory: [{
    paymentMethod: String,
    paymentAmount: Number,
    paidAt: Date,
    paidBy: mongoose.Schema.Types.ObjectId,
  }],
}, { timestamps: true })

const Receipt = mongoose.models.Receipt || mongoose.model('Receipt', receiptSchema)

async function deduplicatePaymentHistory() {
  try {
    console.log('🔌 Connecting to MongoDB...')
    await mongoose.connect(MONGODB_URI)
    console.log('✅ Connected to MongoDB')

    // Find all receipts with payment history
    const receipts = await Receipt.find({ 
      paymentHistory: { $exists: true, $ne: [] } 
    }).exec()

    console.log(`\n📋 Found ${receipts.length} receipts with payment history`)

    let updatedCount = 0
    let totalDuplicatesRemoved = 0

    for (const receipt of receipts) {
      if (!receipt.paymentHistory || receipt.paymentHistory.length <= 1) {
        continue
      }

      const originalLength = receipt.paymentHistory.length
      
      // Sort by date first
      const sortedPayments = receipt.paymentHistory.sort((a, b) => 
        new Date(a.paidAt).getTime() - new Date(b.paidAt).getTime()
      )
      
      // Deduplicate by creating a map with unique keys based on amount and rounded timestamp
      const uniquePayments = new Map()
      
      for (const payment of sortedPayments) {
        const paidAtTime = new Date(payment.paidAt).getTime()
        // Round to nearest minute to catch near-duplicate timestamps
        const roundedTime = Math.floor(paidAtTime / 60000) * 60000
        
        // Create a unique key based on payment details with rounded time
        const key = `${payment.paymentMethod}-${payment.paymentAmount}-${roundedTime}`
        
        // Only keep the first occurrence of each unique payment
        if (!uniquePayments.has(key)) {
          uniquePayments.set(key, payment)
        }
      }

      const deduplicatedHistory = Array.from(uniquePayments.values())
      const duplicatesRemoved = originalLength - deduplicatedHistory.length

      if (duplicatesRemoved > 0) {
        receipt.paymentHistory = deduplicatedHistory
        await receipt.save()
        updatedCount++
        totalDuplicatesRemoved += duplicatesRemoved

        console.log(`✅ Receipt ${receipt.receiptNumber || receipt._id}: Removed ${duplicatesRemoved} duplicate(s) (${originalLength} → ${deduplicatedHistory.length})`)
      }
    }

    console.log(`\n✨ Deduplication complete!`)
    console.log(`   Updated receipts: ${updatedCount}`)
    console.log(`   Total duplicates removed: ${totalDuplicatesRemoved}`)

  } catch (error) {
    console.error('❌ Error:', error)
    process.exit(1)
  } finally {
    await mongoose.disconnect()
    console.log('\n🔌 Disconnected from MongoDB')
  }
}

// Run the script
deduplicatePaymentHistory()
