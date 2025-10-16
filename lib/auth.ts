import { cookies } from "next/headers"
import { SignJWT, jwtVerify } from "jose"
import { type NextRequest, NextResponse } from "next/server"
import { connectDB } from "./db"
import { UserModel, type IUser } from "./models/User"

const secret = process.env.JWT_SECRET
if (!secret) throw new Error("JWT_SECRET env var is required")
const key = new TextEncoder().encode(secret)

export type Role = "admin" | "tl" | "employee"

export async function signToken(payload: { _id: string; role: Role; name: string; email: string }) {
  return await new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setExpirationTime("7d").sign(key)
}

export async function verifyToken(token: string) {
  const { payload } = await jwtVerify(token, key)
  return payload as { _id: string; role: Role; name: string; email: string; exp: number; iat: number }
}

export async function getUserFromCookie() {
  const cookieStore = await cookies()
  const token = cookieStore.get("token")?.value
  if (!token) return null
  try {
    const payload = await verifyToken(token)
    await connectDB()
    const user = await UserModel.findById(payload._id).lean<IUser>().exec()
    if (!user) return null
    return { _id: String(user._id), role: user.role, name: user.name, email: user.email }
  } catch {
    return null
  }
}

export function requireRole(req: NextRequest, roles: Role[]) {
  return (async () => {
    const token = req.cookies.get("token")?.value
    if (!token) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
    try {
      const payload = await verifyToken(token)
      if (!roles.includes(payload.role as Role)) {
        return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
      }
      return { user: payload }
    } catch {
      return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
    }
  })()
}
