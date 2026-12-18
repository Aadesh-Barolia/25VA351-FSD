import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  read: { type: Boolean, default: false }
}, { timestamps: true });

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
export default mongoose.model("Notification", notificationSchema);
