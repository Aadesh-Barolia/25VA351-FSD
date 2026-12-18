import mongoose from "mongoose";

const leaveSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  type: { type: String, enum: ["Casual", "Sick", "Earned"], required: true },
  from: { type: String, required: true },
  to: { type: String, required: true },
  days: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Pending" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null }
}, { timestamps: true });

leaveSchema.index({ employee: 1, from: 1, to: 1 });
leaveSchema.index({ status: 1, employee: 1 });
export default mongoose.model("Leave", leaveSchema);
