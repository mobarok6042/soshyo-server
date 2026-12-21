import { model, Schema, type InferSchemaType } from "mongoose";
import { DISTRICTS } from "../../constants/districts.js";
import { PAYMENT_METHODS } from "../payment/gateway.js";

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
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "sslcommerz", required: true },
    tranId: { type: String, required: true, unique: true },
    // Set by the buyer after delivery. Kept here because one order has at most one review.
    rating: { type: Number, min: 1, max: 5 },
    review: { type: String, trim: true, maxlength: 500 },
    reviewedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Farm ratings are read for every batch card.
orderSchema.index({ operatorEmail: 1, rating: 1 });

export type Order = InferSchemaType<typeof orderSchema>;
export const Order = model("Order", orderSchema);
