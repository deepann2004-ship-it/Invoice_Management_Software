import { type NextRequest, NextResponse } from "next/server"
import { requireRole } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { TeamModel } from "@/lib/models/Team"
import { UserModel } from "@/lib/models/User"

export async function GET(req: NextRequest) {
  const gate = await requireRole(req, ["admin", "tl"])
  if ("error" in gate) return gate.error
  await connectDB()
  const teams = await TeamModel.find().lean().exec()
  return NextResponse.json({ teams })
}

export async function POST(req: NextRequest) {
  const gate = await requireRole(req, ["admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const { name, businessTlId, technicalTlId, memberIds = [] } = await req.json()

  if (!name || !businessTlId || !technicalTlId) {
    return NextResponse.json({ error: "Name, business TL, and technical TL are required" }, { status: 400 })
  }

  if (businessTlId === technicalTlId) {
    return NextResponse.json({ error: "Business and technical TLs must be different users" }, { status: 400 })
  }

  const tlUsers = await UserModel.find({ _id: { $in: [businessTlId, technicalTlId] } })
    .select("_id role department")
    .lean()
    .exec()

  if (tlUsers.length !== 2) {
    return NextResponse.json({ error: "Selected TLs could not be found" }, { status: 400 })
  }

  const businessTl = tlUsers.find((u: any) => String(u._id) === String(businessTlId))
  const technicalTl = tlUsers.find((u: any) => String(u._id) === String(technicalTlId))

  const isValidBusinessTl = businessTl?.role === "tl" && businessTl?.department === "Business"
  const isValidTechnicalTl =
    technicalTl?.role === "tl" && (technicalTl?.department === "Software developer" || technicalTl?.department === "Web developer")

  if (!isValidBusinessTl || !isValidTechnicalTl) {
    return NextResponse.json({ error: "Invalid TL selection. Choose a Business TL and a Software/Web TL." }, { status: 400 })
  }

  const team = await TeamModel.create({ name, businessTlId, technicalTlId, memberIds })
  if (Array.isArray(memberIds) && memberIds.length > 0) {
    await UserModel.updateMany({ _id: { $in: memberIds } }, { $set: { teamId: team._id } })
  }
  await UserModel.updateMany({ _id: { $in: [businessTlId, technicalTlId] } }, { $set: { teamId: team._id } })
  return NextResponse.json({ team })
}

export async function DELETE(req: NextRequest) {
  const gate = await requireRole(req, ["admin"])
  if ("error" in gate) return gate.error
  await connectDB()
  const { teamId } = await req.json()

  if (!teamId) {
    return NextResponse.json({ error: "Team ID is required" }, { status: 400 })
  }

  const team = await TeamModel.findById(teamId)
  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 })
  }

  const affectedUserIds = [team.businessTlId, team.technicalTlId, ...(team.memberIds || [])]

  if (affectedUserIds.length > 0) {
    await UserModel.updateMany(
      { _id: { $in: affectedUserIds } },
      { $set: { teamId: null } },
    )
  }

  await TeamModel.findByIdAndDelete(teamId)
  return NextResponse.json({ success: true })
}
