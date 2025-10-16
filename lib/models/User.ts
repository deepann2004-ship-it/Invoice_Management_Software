import type mongoose from "mongoose"
import { Schema, models, model, type Model } from "mongoose"

export type UserRole = "admin" | "tl" | "employee"

export interface IUser {
  _id: mongoose.Types.ObjectId
  name: string
  email: string
  passwordHash: string
  role: UserRole
  department: "Software developer" | "Web developer" | "Business"
  teamId?: mongoose.Types.ObjectId | null
  createdAt: Date
  updatedAt: Date
}

const departmentEnum = ["Software developer", "Web developer", "Business"] as const

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "tl", "employee"], required: true },
    department: { type: String, enum: departmentEnum, required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
  },
  { timestamps: true },
)

const existingUserModel = models.User as Model<IUser> | undefined
if (existingUserModel && !existingUserModel.schema.path("department")) {
  existingUserModel.schema.add({
    department: { type: String, enum: departmentEnum, required: true },
  })
}

export const UserModel = existingUserModel || model<IUser>("User", UserSchema)
