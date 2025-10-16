import mongoose from "mongoose"

const MONGODB_URI = process.env.MONGODB_URI
if (!MONGODB_URI) {
  throw new Error("MONGODB_URI env var is required")
}

type GlobalWithMongoose = typeof globalThis & {
  _mongooseConn?: { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null }
}

let cached = (global as GlobalWithMongoose)._mongooseConn
if (!cached) {
  cached = (global as GlobalWithMongoose)._mongooseConn = { conn: null, promise: null }
}

export async function connectDB() {
  if (cached!.conn) return cached!.conn
  if (!cached!.promise) {
    cached!.promise = mongoose.connect(MONGODB_URI).then((m) => m)
  }
  cached!.conn = await cached!.promise
  return cached!.conn
}
