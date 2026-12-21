import { model, Schema, type InferSchemaType } from "mongoose";
import { DISTRICTS } from "../../constants/districts.js";
import { CROP_CATEGORIES } from "../crop/crop.model.js";

/** What an operator can choose in the Add a Batch form. */
export const BATCH_CROP_TYPES = ["Rice", "Wheat", "Fruit", "Vegetable", "Spice", "Meat", "Grain", "Other"] as const;
// Older batches took their category from the crop list, so both sets are valid.
export const BATCH_CATEGORIES = [...new Set([...CROP_CATEGORIES, ...BATCH_CROP_TYPES])];

export const BATCH_STATUSES = ["open", "dispatched", "delivered", "cancelled"] as const;

const wholeNumber = { validator: Number.isInteger, message: "{PATH} must be a whole number" };

const batchSchema = new Schema(
  {
    // Set only when the name the operator typed is in the admin's crop list.
    cropId: { type: Schema.Types.ObjectId, ref: "Crop", index: true },
    cropName: { type: String, required: true },
    category: { type: String, enum: BATCH_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    district: { type: String, enum: DISTRICTS, required: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 1, validate: wholeNumber },
    // Goes down only after a validated payment, with one atomic conditional update.
    availableKg: { type: Number, required: true, min: 0, validate: wholeNumber },
    pricePerKg: { type: Number, required: true, min: 1 },
    minOrderKg: { type: Number, required: true, min: 1, validate: wholeNumber },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BATCH_STATUSES, default: "open", required: true },
    operatorName: { type: String, required: true },
    operatorEmail: { type: String, required: true, index: true },
    farmName: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The public list always filters by status and shows the newest first by default.
batchSchema.index({ status: 1, createdAt: -1 });

export type Batch = InferSchemaType<typeof batchSchema>;
export const Batch = model("Batch", batchSchema);
