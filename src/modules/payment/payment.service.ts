import mongoose from "mongoose";
import { z } from "zod";
import { HttpError } from "../../utils/http-error.js";
import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import type { PaymentGateway } from "./gateway.js";
import { Payment, PAYMENT_STATUSES } from "./payment.model.js";

/**
 * Called after a gateway says a payment succeeded. Nothing in that message is trusted:
 * the payment is looked up at the gateway and compared with our own order.
 * Safe to call more than once for the same payment.
 */
export async function confirmPayment(tranId: string, valId: string, gateway: PaymentGateway) {
  const order = await Order.findOne({ tranId });
  if (!order) throw new HttpError(404, "Order not found");
  if (order.paymentStatus !== "unpaid") return;

  const result = await gateway.check(valId);
  const isValid =
    result.isPaid &&
    result.tranId === order.tranId &&
    result.currency === "BDT" &&
    Math.abs(result.amount - order.totalAmount) < 0.01;
  if (!isValid) throw new HttpError(400, "The payment could not be validated");

  await mongoose.connection.transaction(async (session) => {
    const unpaid = await Order.findOne({ _id: order._id, paymentStatus: "unpaid" }).session(session);
    if (!unpaid) return; // another callback for the same payment finished first

    // One atomic, conditional update: two buyers can never both take the last kg.
    const batch = await Batch.findOneAndUpdate(
      { _id: order.batchId, status: "open", availableKg: { $gte: order.quantityKg } },
      { $inc: { availableKg: -order.quantityKg } },
      { returnDocument: "after", session },
    );
    unpaid.set(
      batch
        ? { status: "confirmed", paymentStatus: "paid" }
        : { status: "cancelled", paymentStatus: "refund_pending" },
    );
    await unpaid.save({ session });
    await Payment.create(
      [
        {
          orderId: order._id,
          batchId: order.batchId,
          tranId,
          valId,
          amount: order.totalAmount,
          status: "VALID",
          cardType: result.cardType,
          buyerEmail: order.buyerEmail,
          operatorEmail: order.operatorEmail,
          cropName: order.cropName,
        },
      ],
      { session },
    );
  });
}

export async function recordUnpaid(tranId: string, status: "FAILED" | "CANCELLED") {
  // Only a pending order can fail, so a repeated or late message changes nothing.
  const order = await Order.findOneAndUpdate({ tranId, status: "pending" }, { status: "failed" });
  if (!order) return;
  await Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId,
    amount: order.totalAmount,
    status,
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });
}

export const getBatchIdFor = async (tranId: string) =>
  (await Order.findOne({ tranId }).select("batchId").lean())?.batchId.toString();

export const listMyPayments = (buyerEmail: string) => Payment.find({ buyerEmail }).sort({ createdAt: -1 }).lean();

export async function listAllPayments(status: unknown) {
  const parsed = z.enum(PAYMENT_STATUSES).safeParse(status);
  const [payments, [revenue]] = await Promise.all([
    Payment.find(parsed.success ? { status: parsed.data } : {}).sort({ createdAt: -1 }).lean(),
    Payment.aggregate<{ total: number }>([
      { $match: { status: "VALID" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);
  return { payments, validRevenue: revenue?.total ?? 0 };
}
