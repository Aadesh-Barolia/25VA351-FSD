import mongoose from "mongoose";

const payrollSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  employeeCode: { type: String, required: true },
  employeeName: { type: String, required: true },
  designation: { type: String, required: true },
  basic: { type: Number, required: true, min: 0 },
  allowances: { type: Number, required: true, min: 0 },
  deductions: { type: Number, required: true, min: 0 },
  gross: { type: Number, required: true, min: 0 },
  netPay: { type: Number, required: true, min: 0 }
}, { timestamps: true });

payrollSchema.index({ employee: 1, month: 1 }, { unique: true });
export default mongoose.model("Payroll", payrollSchema);
