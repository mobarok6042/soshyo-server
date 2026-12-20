import { z } from "zod";
import { HttpError } from "../../utils/http-error.js";
import { Batch } from "../batch/batch.model.js";
import { Crop, CROP_CATEGORIES } from "./crop.model.js";

export const cropInput = z.object({
  name: z.string().trim().min(2).max(60),
  category: z.enum(CROP_CATEGORIES),
  image: z.url(),
  season: z.string().trim().min(3).max(60),
  description: z.string().trim().min(10).max(500),
});
export const cropUpdate = cropInput.partial().extend({ isActive: z.boolean().optional() });

export const listActiveCrops = () => Crop.find({ isActive: true }).sort({ name: 1 }).lean();
export const listAllCrops = () => Crop.find().sort({ createdAt: -1 }).lean();
export const createCrop = (input: z.infer<typeof cropInput>) => Crop.create(input);

export async function updateCrop(id: string, input: z.infer<typeof cropUpdate>) {
  const crop = await Crop.findByIdAndUpdate(id, input, { returnDocument: "after", runValidators: true });
  if (!crop) throw new HttpError(404, "Crop not found");
  return crop;
}

export async function deleteCrop(id: string) {
  if (await Batch.exists({ cropId: id })) {
    throw new HttpError(409, "This crop is used by a batch. Make it inactive instead.");
  }
  const crop = await Crop.findByIdAndDelete(id);
  if (!crop) throw new HttpError(404, "Crop not found");
}
