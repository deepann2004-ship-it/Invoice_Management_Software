import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

dotenv.config({ path: join(__dirname, '..', '.env.local') })

const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI) {
  console.error('MONGODB_URI is not defined in .env.local')
  process.exit(1)
}

function generateReceiptNumber() {
  return `REC${Math.floor(100000 + Math.random() * 900000)}`
}

async function updateReceiptNumbers() {
  try {
    await mongoose.connect(MONGODB_URI)
    console.log('Connected to MongoDB')

    const db = mongoose.connection.db
    const receiptsCollection = db.collection('receipts')

    // Find all receipts with old format (RCP-...)
    const receipts = await receiptsCollection.find({}).toArray()

    console.log(`Found ${receipts.length} receipts to check`)

    let updated = 0
    for (const receipt of receipts) {
      // Check if receipt number doesn't match new format (RECXXXXXX)
      if (!receipt.receiptNumber || !receipt.receiptNumber.match(/^REC\d{6}$/)) {
        const newReceiptNumber = generateReceiptNumber()
        await receiptsCollection.updateOne(
          { _id: receipt._id },
          { $set: { receiptNumber: newReceiptNumber } }
        )
        console.log(`Updated receipt ${receipt._id} from "${receipt.receiptNumber}" to "${newReceiptNumber}"`)
        updated++
        // Small delay to ensure unique timestamps
        await new Promise(resolve => setTimeout(resolve, 10))
      }
    }

    console.log(`\nSuccessfully updated ${updated} receipts`)
    await mongoose.connection.close()
    console.log('Database connection closed')
  } catch (error) {
    console.error('Error:', error)
    process.exit(1)
  }
}

updateReceiptNumbers()
