import type { RequestHandler } from "express";
import * as service from "./crop.service.js";

type ById = RequestHandler<{ id: string }>;

export const listActive: RequestHandler = async (_req, res) => {
  res.json(await service.listActiveCrops());
};
export const listAll: RequestHandler = async (_req, res) => {
  res.json(await service.listAllCrops());
};
export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.createCrop(service.cropInput.parse(req.body)));
};
export const update: ById = async (req, res) => {
  res.json(await service.updateCrop(req.params.id, service.cropUpdate.parse(req.body)));
};
export const remove: ById = async (req, res) => {
  await service.deleteCrop(req.params.id);
  res.status(204).end();
};
