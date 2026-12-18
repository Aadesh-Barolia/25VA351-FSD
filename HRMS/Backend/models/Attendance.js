import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  date: { type: String, required: true },
  checkIn: { type: Date, required: true },
  checkOut: { type: Date, default: null },
  hours: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ["Present", "Late", "Half Day"], default: "Present" }
}, { timestamps: true });

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1 });
export default mongoose.model("Attendance", attendanceSchema);
