import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    items: [
      {
        product: {
          id: String,
          name: String,
          price: Number,
          image: String,
          category: String,
          unit: String,
          brand: String,
          costPrice: Number,
        },
        quantity: {
          type: Number,
          default: 1,
        },
      },
    ],
    recipientInfo: {
      senderName: String,
      senderPhone: String,
      senderEmail: String,
      recipientName: String,
      recipientPhone: String,
      recipientAddress: String,
      recipientCity: String,
      deliveryDate: String,
      deliveryTimeSlot: String,
      note: String,
    },
    paymentMethod: {
      type: String,
      enum: ["cod", "vietqr", "vnpay", "momo"],
      default: "cod",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "refunded"],
      default: "pending",
    },
    paymentTransactionId: {
      type: String,
      default: "",
    },
    paymentPaidAt: {
      type: Date,
    },
    paymentResponseMessage: {
      type: String,
      default: "",
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    orderStatus: {
      type: String,
      enum: ["pending", "preparing", "photo_sent", "delivering", "completed", "cancelled"],
      default: "pending",
    },
    pointsEarned: {
      type: Number,
      default: 0,
    },
    pointsAwarded: {
      type: Boolean,
      default: false,
    },
    subtotal: {
      type: Number,
      required: true,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    voucherCode: {
      type: String,
      default: "",
    },
    shippingFee: {
      type: Number,
      default: 0,
    },
    total: {
      type: Number,
      required: true,
      default: 0,
    },
    statusHistory: [
      {
        status: String,
        title: String,
        time: String,
        description: String,
        completed: Boolean,
        current: Boolean,
      },
    ],
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
