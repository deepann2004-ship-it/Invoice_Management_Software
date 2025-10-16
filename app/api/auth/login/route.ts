import { type NextRequest, NextResponse } from "next/server"
import { connectDB } from "@/lib/db"
import { UserModel } from "@/lib/models/User"
import bcrypt from "bcryptjs"
import { signToken } from "@/lib/auth"

export async function POST(req: NextRequest) {
  await connectDB()
  const { email, password } = await req.json()
  const user = await UserModel.findOne({ email }).exec()
  if (!user) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
  const ok = await bcrypt.compare(password, user.passwordHash)
  if (!ok) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
  const jwt = await signToken({ _id: String(user._id), role: user.role, name: user.name, email: user.email })
  const res = NextResponse.json({ user: { id: String(user._id), role: user.role, name: user.name, email: user.email } })
  res.cookies.set("token", jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  })
  return res
}
