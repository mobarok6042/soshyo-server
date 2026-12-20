import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";
import { User } from "../user/user.model.js";

const countIf = (condition: object) => ({ $sum: { $cond: [condition, 1, 0] } });

export async function buyerStats(buyerEmail: string) {
  const [row] = await Order.aggregate([
    { $match: { buyerEmail } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        activeOrders: countIf({ $in: ["$status", ["confirmed", "dispatched"]] }),
        totalKg: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$quantityKg", 0] } },
        totalSpent: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0] } },
      },
    },
    { $project: { _id: 0 } },
  ]);
  return row ?? { totalOrders: 0, activeOrders: 0, totalKg: 0, totalSpent: 0 };
}

export async function operatorStats(operatorEmail: string) {
  const [[batches], [payments]] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: countIf({ $eq: ["$status", "open"] }),
          soldKg: { $sum: { $subtract: ["$totalKg", "$availableKg"] } },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { operatorEmail, status: "VALID" } },
      { $group: { _id: null, revenue: { $sum: "$amount" } } },
    ]),
  ]);
  return {
    totalBatches: batches?.totalBatches ?? 0,
    openBatches: batches?.openBatches ?? 0,
    soldKg: batches?.soldKg ?? 0,
    revenue: payments?.revenue ?? 0,
  };
}

export async function adminStats() {
  const [[people], totalBatches, [payments], revenueByCategory] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: countIf({ $eq: ["$role", "user"] }),
          totalOperators: countIf({ $eq: ["$role", "operator"] }),
          waitingOperators: countIf({ $and: [{ $eq: ["$role", "operator"] }, { $ne: ["$isVerified", true] }] }),
        },
      },
    ]),
    Batch.countDocuments(),
    Payment.aggregate([
      { $match: { status: "VALID" } },
      { $group: { _id: null, revenue: { $sum: "$amount" } } },
    ]),
    Payment.aggregate<{ category: string; revenue: number }>([
      { $match: { status: "VALID" } },
      { $lookup: { from: "batches", localField: "batchId", foreignField: "_id", as: "batch" } },
      { $unwind: "$batch" },
      { $group: { _id: "$batch.category", revenue: { $sum: "$amount" } } },
      { $sort: { revenue: -1 } },
      { $project: { _id: 0, category: "$_id", revenue: 1 } },
    ]),
  ]);
  return {
    totalUsers: people?.totalUsers ?? 0,
    totalOperators: people?.totalOperators ?? 0,
    waitingOperators: people?.waitingOperators ?? 0,
    totalBatches,
    revenue: payments?.revenue ?? 0,
    revenueByCategory,
  };
}
