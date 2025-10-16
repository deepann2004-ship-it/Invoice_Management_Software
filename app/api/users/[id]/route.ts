import { type NextRequest, NextResponse } from "next/server"
import { connectDB } from "@/lib/db"
import { UserModel } from "@/lib/models/User"
import { requireRole } from "@/lib/auth"

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole(req, ["admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const body = await req.json()
  const { name, role } = body
  if (role && !["tl", "employee"].includes(role)) {
    return NextResponse.json({ error: "Role must be tl or employee" }, { status: 400 })
  }
  const updated = await UserModel.findByIdAndUpdate(
    (await params).id,
    { $set: { name, role } },
    { new: true, projection: { passwordHash: 0 } },
  )
  return NextResponse.json({ user: updated })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole(req, ["admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const { id } = await params
  await UserModel.findByIdAndDelete(id)
  return NextResponse.json({ ok: true })
}
