import mongoose from "mongoose";

const VoucherSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true, sparse: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ["percent", "fixed", "freeship"], default: "percent" },
    value: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 0 },
    minOrder: { type: Number, default: 0 },
    usageLimit: { type: Number, default: 100 },
    usedCount: { type: Number, default: 0 },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    description: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.Voucher || mongoose.model("Voucher", VoucherSchema);
