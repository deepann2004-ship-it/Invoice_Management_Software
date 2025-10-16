import { type NextRequest, NextResponse } from "next/server"
import { connectDB } from "@/lib/db"
import { UserModel } from "@/lib/models/User"
import { requireRole } from "@/lib/auth"
import bcrypt from "bcryptjs"

export async function GET(req: NextRequest) {
  const gate = await requireRole(req, ["admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const users = await UserModel.find({ role: { $in: ["tl", "employee"] } }, { passwordHash: 0 })
    .lean()
    .exec()
  return NextResponse.json({ users })
}

export async function POST(req: NextRequest) {
  const gate = await requireRole(req, ["admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const { name, email, password, role, department } = await req.json()
  if (!["tl", "employee"].includes(role)) {
    return NextResponse.json({ error: "Role must be tl or employee" }, { status: 400 })
  }
  if (!["Software developer", "Web developer", "Business"].includes(department)) {
    return NextResponse.json({ error: "Invalid department" }, { status: 400 })
  }
  const exists = await UserModel.findOne({ email }).lean().exec()
  if (exists) return NextResponse.json({ error: "Email already exists" }, { status: 409 })
  const passwordHash = await bcrypt.hash(password, 10)
  const user = await UserModel.create({ name, email, passwordHash, role, department })
  return NextResponse.json(
    { user: { id: String(user._id), name: user.name, email: user.email, role: user.role, department: user.department } },
    { status: 201 },
  )
}
