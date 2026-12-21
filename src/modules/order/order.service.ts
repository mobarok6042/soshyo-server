import { randomBytes } from "node:crypto";
import { z } from "zod";
import { DISTRICTS } from "../../constants/districts.js";
import { HttpError } from "../../utils/http-error.js";
import { getBatch } from "../batch/batch.service.js";
import { PAYMENT_METHODS, type PaymentGateway, type PaymentMethod } from "../payment/gateway.js";
import type { UserDocument } from "../user/user.model.js";
import { Order, ORDER_STATUSES } from "./order.model.js";

// The largest single payment SSLCommerz accepts. Stripe's limit is higher.
const MAX_AMOUNT = 500_000;

export const orderInput = z.object({
  batchId: z.string(),
  quantityKg: z.number().int("must be a whole number").positive(),
  buyerPhone: z.string().trim().regex(/^(\+?88)?01[3-9]\d{8}$/, "must be a valid Bangladeshi number"),
  deliveryDistrict: z.enum(DISTRICTS),
  deliveryAddress: z.string().trim().min(5).max(300),
  paymentMethod: z.enum(PAYMENT_METHODS).default("sslcommerz"),
});

export const reviewInput = z.object({
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().max(500).default(""),
});

const METHOD_NAMES: Record<PaymentMethod, string> = { stripe: "Stripe", sslcommerz: "SSLCommerz" };

export async function placeOrder(
  buyer: UserDocument,
  input: z.infer<typeof orderInput>,
  gateways: Record<PaymentMethod, PaymentGateway>,
) {
  const { batchId, quantityKg, ...details } = input;
  const gateway = gateways[input.paymentMethod];
  const methodName = METHOD_NAMES[input.paymentMethod];
  if (!gateway.isReady()) throw new HttpError(503, `${methodName} payment is not available right now.`);

  const batch = await getBatch(batchId);
  if (batch.status !== "open") throw new HttpError(409, "This batch is no longer open for orders.");
  if (batch.harvestDate <= new Date()) throw new HttpError(409, "The harvest date has passed.");
  if (batch.availableKg === 0) throw new HttpError(409, "This batch is sold out.");
  if (quantityKg < batch.minOrderKg) throw new HttpError(400, `The minimum order is ${batch.minOrderKg} kg.`);
  if (quantityKg > batch.availableKg) throw new HttpError(409, `Only ${batch.availableKg} kg is left.`);

  const totalAmount = quantityKg * batch.pricePerKg + batch.deliveryCharge;
  if (totalAmount > MAX_AMOUNT) throw new HttpError(400, "One order cannot be more than BDT 500,000.");

  const order = await Order.create({
    ...details,
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    // SSLCommerz allows at most 30 characters.
    tranId: `SOSH${randomBytes(12).toString("hex")}`,
  });

  try {
    return { url: await gateway.init(order, batch.category), tranId: order.tranId };
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed" });
    throw new HttpError(502, `The ${methodName} page could not be opened. Try again or choose another payment method.`);
  }
}

export async function listMyOrders(buyerEmail: string, status: unknown) {
  const parsed = z.enum(ORDER_STATUSES).safeParse(status);
  return Order.find({ buyerEmail, ...(parsed.success ? { status: parsed.data } : {}) })
    .sort({ createdAt: -1 })
    .lean();
}

export async function getMyOrder(buyerEmail: string, tranId: string) {
  const order = await Order.findOne({ buyerEmail, tranId }).lean();
  if (!order) throw new HttpError(404, "Order not found");
  return order;
}

/** Only the buyer of a delivered order can review it. Sending it again changes the review. */
export async function reviewOrder(buyerEmail: string, tranId: string, input: z.infer<typeof reviewInput>) {
  const order = await Order.findOneAndUpdate(
    { buyerEmail, tranId, status: "delivered" },
    { ...input, reviewedAt: new Date() },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!order) throw new HttpError(409, "You can review an order after it is delivered.");
  return order;
}

/** Average rating per farm, keyed by the operator's email. */
export async function getFarmRatings(operatorEmails: string[]) {
  const rows = await Order.aggregate<{ _id: string; average: number; count: number }>([
    { $match: { operatorEmail: { $in: operatorEmails }, rating: { $gte: 1 } } },
    { $group: { _id: "$operatorEmail", average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map(({ _id, average, count }) => [_id, { average: Math.round(average * 10) / 10, count }]));
}

/** The newest reviews of a farm. Only the buyer's first name is made public. */
export async function getFarmReviews(operatorEmail: string) {
  const orders = await Order.find({ operatorEmail, rating: { $gte: 1 } })
    .sort({ reviewedAt: -1 })
    .limit(6)
    .select("buyerName batchTitle rating review reviewedAt")
    .lean();
  return orders.map(({ _id, buyerName, batchTitle, rating, review, reviewedAt }) => ({
    _id,
    buyer: buyerName.trim().split(/\s+/)[0],
    batchTitle,
    rating,
    review,
    reviewedAt,
  }));
}
