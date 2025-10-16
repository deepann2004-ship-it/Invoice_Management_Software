import { type NextRequest, NextResponse } from "next/server"
import { Types } from "mongoose"
import { getUserFromCookie } from "@/lib/auth"
import { connectDB } from "@/lib/db"
import { UserModel } from "@/lib/models/User"
import { TeamModel } from "@/lib/models/Team"

export async function GET(_req: NextRequest) {
  try {
    const user = await getUserFromCookie()
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    // If user is a TL, get their team members
    if (user.role === 'tl') {
      const tlObjectId = new Types.ObjectId(user._id)

      const team = await TeamModel.findOne({
        $or: [{ businessTlId: tlObjectId }, { technicalTlId: tlObjectId }],
      })
        .lean()
        .exec()

      const memberIdSet = new Set<string>([user._id])

      if (team) {
        const { businessTlId, technicalTlId, memberIds } = team as any

        if (businessTlId) memberIdSet.add(String(businessTlId))
        if (technicalTlId) memberIdSet.add(String(technicalTlId))

        if (Array.isArray(memberIds)) {
          for (const id of memberIds) {
            if (id) memberIdSet.add(String(id))
          }
        }
      }

      const teamMembers = await UserModel.find({
        _id: { $in: Array.from(memberIdSet).map((id) => new Types.ObjectId(id)) },
      })
        .select('-passwordHash -__v')
        .lean()

      return NextResponse.json({ members: teamMembers })
    }
    
    // If user is an admin, get all users (or handle as needed)
    if (user.role === 'admin') {
      const users = await UserModel.find().select('-passwordHash -__v').lean()
      return NextResponse.json({ members: users })
    }

    // For regular employees, just return their own data
    const employeeData = await UserModel.findById(new Types.ObjectId(user._id)).select('-passwordHash -__v').lean()
    return NextResponse.json({ members: employeeData ? [employeeData] : [] })

  } catch (error) {
    console.error("Error fetching team members:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
