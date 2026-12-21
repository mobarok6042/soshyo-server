import mongoose, { type QueryFilter, type SortOrder } from "mongoose";
import { z } from "zod";
import { DISTRICTS } from "../../constants/districts.js";
import { HttpError } from "../../utils/http-error.js";
import { Crop } from "../crop/crop.model.js";
import { Order } from "../order/order.model.js";
import type { UserDocument } from "../user/user.model.js";
import { Batch, BATCH_CATEGORIES, BATCH_CROP_TYPES, BATCH_STATUSES } from "./batch.model.js";

const details = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(2000),
  image: z.url(),
  district: z.enum(DISTRICTS),
  harvestDate: z.coerce.date().refine((date) => date > new Date(), "must be in the future"),
  totalKg: z.number().int().positive().max(1_000_000),
  pricePerKg: z.number().positive().max(100_000),
  minOrderKg: z.number().int().positive(),
  deliveryCharge: z.number().min(0).max(100_000),
});
const minFitsTotal = (batch: { minOrderKg: number; totalKg: number }) => batch.minOrderKg <= batch.totalKg;
const minMessage = { path: ["minOrderKg"], message: "cannot be more than the total kg" };

export const batchInput = details
  .extend({ category: z.enum(BATCH_CROP_TYPES), cropName: z.string().trim().min(2).max(60) })
  .refine(minFitsTotal, minMessage);
export const batchUpdate = details.refine(minFitsTotal, minMessage);
export const statusInput = z.object({ status: z.enum(BATCH_STATUSES) });

const SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  "price-asc": { pricePerKg: 1, _id: 1 },
  "price-desc": { pricePerKg: -1, _id: 1 },
  "harvest-soon": { harvestDate: 1, _id: 1 },
};

// Unknown values fall back to the default, so an edited URL never breaks the page.
export const listQuery = z.object({
  search: z.string().trim().max(100).catch(""),
  category: z.enum(BATCH_CATEGORIES).optional().catch(undefined),
  district: z.enum(DISTRICTS).optional().catch(undefined),
  sort: z.enum(["newest", "price-asc", "price-desc", "harvest-soon"]).catch("newest"),
  inStock: z.literal("true").optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).catch(9),
});

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listOpenBatches(input: z.infer<typeof listQuery>) {
  const { search, category, district, sort, inStock, page, limit } = input;
  const query: QueryFilter<Batch> = { status: "open" };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    query.$or = [{ title: pattern }, { cropName: pattern }];
  }
  if (category) query.category = category;
  if (district) query.district = district;
  if (inStock) query.availableKg = { $gt: 0 };

  const [batches, total] = await Promise.all([
    Batch.find(query).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit).lean(),
    Batch.countDocuments(query),
  ]);
  return { batches, total, page, totalPages: Math.ceil(total / limit) };
}

export async function getBatch(id: string) {
  const batch = mongoose.isValidObjectId(id) ? await Batch.findById(id).lean() : null;
  if (!batch) throw new HttpError(404, "Batch not found");
  return batch;
}

export const listOperatorBatches = (operatorEmail: string) =>
  Batch.find({ operatorEmail }).sort({ createdAt: -1 }).lean();

export async function listAllBatches(status: unknown) {
  const parsed = z.enum(BATCH_STATUSES).safeParse(status);
  return Batch.find(parsed.success ? { status: parsed.data } : {}).sort({ createdAt: -1 }).lean();
}

/** An operator only ever reaches their own batches. Anyone else's looks like it does not exist. */
async function getOwnBatch(id: string, operatorEmail: string) {
  const batch = await Batch.findOne({ _id: id, operatorEmail });
  if (!batch) throw new HttpError(404, "Batch not found");
  return batch;
}

export async function createBatch(operator: UserDocument, input: z.infer<typeof batchInput>) {
  if (!operator.farmName) throw new HttpError(400, "Add your farm name in your profile first.");
  // Strength 2 ignores upper and lower case, so "himsagar mango" finds "Himsagar Mango".
  const crop = await Crop.findOne({ name: input.cropName }).collation({ locale: "en", strength: 2 });
  if (crop && !crop.isActive) throw new HttpError(400, `${crop.name} is not accepted for new batches right now.`);
  return Batch.create({
    ...input,
    cropId: crop?._id,
    cropName: crop?.name ?? input.cropName,
    availableKg: input.totalKg,
    status: "open",
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
  });
}

export async function updateBatch(id: string, operatorEmail: string, input: z.infer<typeof batchUpdate>) {
  const batch = await getOwnBatch(id, operatorEmail);
  if (batch.status !== "open") throw new HttpError(409, "Only an open batch can be edited.");
  const soldKg = batch.totalKg - batch.availableKg;
  if (input.totalKg < soldKg) {
    throw new HttpError(400, `Total kg cannot be lower than the ${soldKg} kg already sold.`);
  }
  // Matching the old kg values makes this fail, not overwrite, if a payment landed in between.
  const updated = await Batch.findOneAndUpdate(
    { _id: batch._id, status: "open", totalKg: batch.totalKg, availableKg: batch.availableKg },
    { ...input, availableKg: input.totalKg - soldKg },
    { returnDocument: "after", runValidators: true },
  );
  if (!updated) throw new HttpError(409, "This batch just changed. Reload and try again.");
  return updated;
}

export async function deleteBatch(id: string, operatorEmail: string) {
  const batch = await getOwnBatch(id, operatorEmail);
  // The "nothing sold" check is part of the delete, so a payment cannot slip in between.
  const { deletedCount } = await Batch.deleteOne({
    _id: batch._id,
    $expr: { $eq: ["$availableKg", "$totalKg"] },
  });
  if (!deletedCount) throw new HttpError(409, "A batch with confirmed orders cannot be deleted.");
}

const TRANSITIONS = {
  dispatched: { from: "open", orders: "confirmed", set: { status: "dispatched" } },
  delivered: { from: "dispatched", orders: "dispatched", set: { status: "delivered" } },
  cancelled: { from: "open", orders: "confirmed", set: { status: "cancelled", paymentStatus: "refund_pending" } },
} as const;

/** Moves a batch to its next status and takes its orders along, in one transaction. */
export async function changeStatus(id: string, operatorEmail: string, to: Batch["status"]) {
  const batch = await getOwnBatch(id, operatorEmail);
  const rule = to === "open" ? undefined : TRANSITIONS[to];
  return mongoose.connection.transaction(async (session) => {
    const updated =
      rule &&
      (await Batch.findOneAndUpdate(
        { _id: batch._id, status: rule.from },
        { status: to },
        { returnDocument: "after", session },
      ));
    if (!updated) throw new HttpError(409, `A batch that is ${batch.status} cannot become ${to}.`);
    await Order.updateMany({ batchId: batch._id, status: rule.orders }, rule.set, { session });
    return updated;
  });
}

export async function getBatchOrders(id: string, operatorEmail: string) {
  const batch = await getOwnBatch(id, operatorEmail);
  // Unpaid attempts are not real buyers, so the list holds only orders that were paid for.
  const orders = await Order.find({ batchId: batch._id, paymentStatus: { $ne: "unpaid" } })
    .sort({ createdAt: -1 })
    .lean();
  const paid = orders.filter((order) => order.paymentStatus === "paid");
  return {
    batch,
    orders,
    summary: {
      totalOrders: orders.length,
      soldKg: paid.reduce((sum, order) => sum + order.quantityKg, 0),
      leftKg: batch.availableKg,
      revenue: paid.reduce((sum, order) => sum + order.totalAmount, 0),
    },
  };
}
