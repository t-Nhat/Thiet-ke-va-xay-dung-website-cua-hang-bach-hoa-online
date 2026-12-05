import mongoose from "mongoose";

const ReviewSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true, sparse: true },
    productId: { type: String, required: true, index: true },
    productSlug: { type: String, required: true, index: true },
    productName: { type: String, default: "" },
    authorName: { type: String, required: true, trim: true },
    authorEmail: { type: String, default: "", trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
    isVerifiedPurchase: { type: Boolean, default: false },
    helpfulCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.Review || mongoose.model("Review", ReviewSchema);
