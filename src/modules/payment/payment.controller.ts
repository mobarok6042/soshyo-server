import type { RequestHandler } from "express";
import { z } from "zod";
import { PAYMENT_METHODS, type PaymentGateway } from "./gateway.js";
import * as service from "./payment.service.js";
import type { StripeGateway } from "./stripe.js";

export type Gateways = { sslcommerz: PaymentGateway; stripe: StripeGateway };

const callbackBody = z.object({ tran_id: z.string().max(60), val_id: z.string().max(100).catch("") });
const stripeSuccessQuery = z.object({ session_id: z.string().startsWith("cs_").max(200) });
const stripeCancelQuery = z.object({ tran_id: z.string().max(60) });

export function createPaymentController({ sslcommerz, stripe }: Gateways, clientUrl: string) {
  const pageUrl = (page: "success" | "fail" | "cancel", params: Record<string, string | undefined>) => {
    const url = new URL(`/payment/${page}`, clientUrl);
    for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
    return url.toString();
  };
  const logFailure = (err: unknown) =>
    console.error("Payment confirmation failed:", err instanceof Error ? err.message : err);

  /** The methods that have their keys set, for the order form. */
  const methods: RequestHandler = (_req, res) => {
    const gateways = { sslcommerz, stripe };
    res.json(PAYMENT_METHODS.filter((method) => gateways[method].isReady()));
  };

  // 303 turns SSLCommerz's POST into a normal page visit.
  const success: RequestHandler = async (req, res) => {
    const body = callbackBody.safeParse(req.body);
    if (!body.success) return res.redirect(303, pageUrl("fail", {}));
    const { tran_id: tranId, val_id: valId } = body.data;
    try {
      await service.confirmPayment(tranId, valId, sslcommerz);
      res.redirect(303, pageUrl("success", { tran_id: tranId }));
    } catch (err) {
      logFailure(err);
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
    if (body.val_id) await service.confirmPayment(body.tran_id, body.val_id, sslcommerz);
    res.json({ received: true });
  };

  // Stripe sends the buyer's browser back with a session id, which is then looked up at Stripe.
  const stripeSuccess: RequestHandler = async (req, res) => {
    const query = stripeSuccessQuery.safeParse(req.query);
    if (!query.success) return res.redirect(303, pageUrl("fail", {}));
    let tranId: string | undefined;
    try {
      const sessionId = query.data.session_id;
      tranId = (await stripe.check(sessionId)).tranId;
      await service.confirmPayment(tranId, sessionId, stripe);
      res.redirect(303, pageUrl("success", { tran_id: tranId }));
    } catch (err) {
      logFailure(err);
      res.redirect(303, pageUrl("fail", { tran_id: tranId, reason: "unconfirmed" }));
    }
  };

  const stripeCancel: RequestHandler = async (req, res) => {
    const query = stripeCancelQuery.safeParse(req.query);
    if (!query.success) return res.redirect(303, pageUrl("cancel", {}));
    await service.recordUnpaid(query.data.tran_id, "CANCELLED");
    res.redirect(303, pageUrl("cancel", { batch: await service.getBatchIdFor(query.data.tran_id) }));
  };

  // Called server to server. It needs the raw body, because Stripe signs the exact bytes.
  const stripeWebhook: RequestHandler = async (req, res) => {
    const event = stripe.readEvent(req.body, req.get("stripe-signature") ?? "");
    if (event?.type === "checkout.session.completed") {
      await service.confirmPayment(event.tranId, event.sessionId, stripe);
    } else if (event) {
      await service.recordUnpaid(event.tranId, "CANCELLED");
    }
    res.json({ received: true });
  };

  return {
    methods,
    success,
    fail: unpaid("fail", "FAILED"),
    cancel: unpaid("cancel", "CANCELLED"),
    ipn,
    stripeSuccess,
    stripeCancel,
    stripeWebhook,
  };
}

export const listMine: RequestHandler = async (req, res) => {
  res.json(await service.listMyPayments(req.user!.email));
};
export const listAll: RequestHandler = async (req, res) => {
  res.json(await service.listAllPayments(req.query.status));
};
