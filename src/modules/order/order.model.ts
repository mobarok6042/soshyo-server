import { model, Schema, type InferSchemaType } from "mongoose";
import { DISTRICTS } from "../../constants/districts.js";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
] as const;
export const ORDER_PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending"] as const;

const orderSchema = new Schema(
  {
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    batchTitle: { type: String, required: true },
    cropName: { type: String, required: true },
    image: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    operatorEmail: { type: String, required: true },
    farmName: { type: String, required: true },
    buyerName: { type: String, required: true },
    buyerEmail: { type: String, required: true, index: true },
    buyerPhone: { type: String, required: true, trim: true },
    deliveryAddress: { type: String, required: true, trim: true },
    deliveryDistrict: { type: String, enum: DISTRICTS, required: true },
    quantityKg: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "{PATH} must be a whole number" },
    },
    pricePerKg: { type: Number, required: true, min: 0 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    // quantityKg * pricePerKg + deliveryCharge, always calculated on the server.
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: "pending", required: true },
    paymentStatus: { type: String, enum: ORDER_PAYMENT_STATUSES, default: "unpaid", required: true },
    tranId: { type: String, required: true, unique: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Order = InferSchemaType<typeof orderSchema>;
export const Order = model("Order", orderSchema);
