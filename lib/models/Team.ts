import type mongoose from "mongoose"
import { Schema, model, models } from "mongoose"

export interface ITeam {
  _id: mongoose.Types.ObjectId
  name: string
  businessTlId: mongoose.Types.ObjectId
  technicalTlId: mongoose.Types.ObjectId
  memberIds: mongoose.Types.ObjectId[]
  createdAt: Date
  updatedAt: Date
}

const TeamSchema = new Schema<ITeam>(
  {
    name: { type: String, required: true },
    businessTlId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    technicalTlId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    memberIds: [{ type: Schema.Types.ObjectId, ref: "User", default: [] }],
  },
  { timestamps: true },
)

if (models.Team) {
  delete models.Team
}

export const TeamModel = model<ITeam>("Team", TeamSchema)
