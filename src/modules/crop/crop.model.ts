import { model, Schema, type InferSchemaType } from "mongoose";

export const CROP_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
] as const;

const cropSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    category: { type: String, enum: CROP_CATEGORIES, required: true },
    image: { type: String, required: true },
    season: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Crop = InferSchemaType<typeof cropSchema>;
export const Crop = model("Crop", cropSchema);
