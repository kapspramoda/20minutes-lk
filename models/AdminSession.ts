import mongoose, { Schema, models } from "mongoose";

const AdminSessionSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "active_admin" },
    sessionId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

const AdminSession =
  models.AdminSession || mongoose.model("AdminSession", AdminSessionSchema);

export default AdminSession;