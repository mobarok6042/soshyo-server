import type { RequestHandler } from "express";
import { getFarmRatings, getFarmReviews } from "../order/order.service.js";
import * as service from "./batch.service.js";

type ById = RequestHandler<{ id: string }>;

export const list: RequestHandler = async (req, res) => {
  const page = await service.listOpenBatches(service.listQuery.parse(req.query));
  const ratings = await getFarmRatings(page.batches.map((batch) => batch.operatorEmail));
  res.json({
    ...page,
    batches: page.batches.map((batch) => ({ ...batch, farmRating: ratings.get(batch.operatorEmail) })),
  });
};
export const getOne: ById = async (req, res) => {
  const batch = await service.getBatch(req.params.id);
  const [ratings, reviews] = await Promise.all([
    getFarmRatings([batch.operatorEmail]),
    getFarmReviews(batch.operatorEmail),
  ]);
  res.json({ ...batch, farmRating: ratings.get(batch.operatorEmail), reviews });
};
export const listMine: RequestHandler = async (req, res) => {
  res.json(await service.listOperatorBatches(req.user!.email));
};
export const listAll: RequestHandler = async (req, res) => {
  res.json(await service.listAllBatches(req.query.status));
};
export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.createBatch(req.account!, service.batchInput.parse(req.body)));
};
export const update: ById = async (req, res) => {
  res.json(await service.updateBatch(req.params.id, req.user!.email, service.batchUpdate.parse(req.body)));
};
export const remove: ById = async (req, res) => {
  await service.deleteBatch(req.params.id, req.user!.email);
  res.status(204).end();
};
export const changeStatus: ById = async (req, res) => {
  const { status } = service.statusInput.parse(req.body);
  res.json(await service.changeStatus(req.params.id, req.user!.email, status));
};
export const listOrders: ById = async (req, res) => {
  res.json(await service.getBatchOrders(req.params.id, req.user!.email));
};
