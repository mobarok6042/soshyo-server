import { model, Schema, type InferSchemaType } from "mongoose";

export const PAYMENT_STATUSES = ["VALID", "FAILED", "CANCELLED"] as const;

const paymentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    tranId: { type: String, required: true },
    // SSLCommerz sends a validation ID for valid payments only.
    valId: {
      type: String,
      required: function (this: { status?: string | null }) {
        return this.status === "VALID";
      },
    },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ["BDT"], default: "BDT", required: true },
    status: { type: String, enum: PAYMENT_STATUSES, required: true },
    cardType: String,
    buyerEmail: { type: String, required: true, index: true },
    operatorEmail: { type: String, required: true, index: true },
    cropName: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// SSLCommerz can call the success route twice. Only one VALID record per transaction is allowed.
paymentSchema.index(
  { tranId: 1 },
  { unique: true, partialFilterExpression: { status: "VALID" } },
);

export type Payment = InferSchemaType<typeof paymentSchema>;
export const Payment = model("Payment", paymentSchema);
