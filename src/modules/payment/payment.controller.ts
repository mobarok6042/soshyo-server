import type { RequestHandler } from "express";
import { z } from "zod";
import * as service from "./payment.service.js";
import type { SslCommerz } from "./sslcommerz.js";

const callbackBody = z.object({ tran_id: z.string().max(60), val_id: z.string().max(100).catch("") });

export function createPaymentController(gateway: SslCommerz, clientUrl: string) {
  const pageUrl = (page: "success" | "fail" | "cancel", params: Record<string, string | undefined>) => {
    const url = new URL(`/payment/${page}`, clientUrl);
    for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
    return url.toString();
  };

  // 303 turns SSLCommerz's POST into a normal page visit.
  const success: RequestHandler = async (req, res) => {
    const body = callbackBody.safeParse(req.body);
    if (!body.success) return res.redirect(303, pageUrl("fail", {}));
    const { tran_id: tranId, val_id: valId } = body.data;
    try {
      await service.confirmPayment(tranId, valId, gateway);
      res.redirect(303, pageUrl("success", { tran_id: tranId }));
    } catch (err) {
      console.error("Payment confirmation failed:", err instanceof Error ? err.message : err);
      res.redirect(303, pageUrl("fail", { tran_id: tranId, reason: "unconfirmed" }));
    }
  };

  const unpaid =
    (page: "fail" | "cancel", status: "FAILED" | "CANCELLED"): RequestHandler =>
    async (req, res) => {
      const body = callbackBody.safeParse(req.body);
      if (!body.success) return res.redirect(303, pageUrl(page, {}));
      await service.recordUnpaid(body.data.tran_id, status);
      res.redirect(303, pageUrl(page, { batch: await service.getBatchIdFor(body.data.tran_id) }));
    };

  // SSLCommerz also calls this server to server, so a closed browser tab does not lose a payment.
  const ipn: RequestHandler = async (req, res) => {
    const body = callbackBody.parse(req.body);
    if (body.val_id) await service.confirmPayment(body.tran_id, body.val_id, gateway);
    res.json({ received: true });
  };

  return { success, fail: unpaid("fail", "FAILED"), cancel: unpaid("cancel", "CANCELLED"), ipn };
}

export const listMine: RequestHandler = async (req, res) => {
  res.json(await service.listMyPayments(req.user!.email));
};
export const listAll: RequestHandler = async (req, res) => {
  res.json(await service.listAllPayments(req.query.status));
};
