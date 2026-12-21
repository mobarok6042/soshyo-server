import Stripe from "stripe";
import type { Env } from "../../config/env.js";
import { HttpError } from "../../utils/http-error.js";
import type { PaymentGateway } from "./gateway.js";

const TIMEOUT_MS = 15_000;
// Stripe needs at least 30 minutes. The extra minute allows for clock differences.
const SESSION_MINUTES = 31;
const APP = "soshyo";

/** Stripe Checkout: the buyer pays on a page hosted by Stripe, so no card data reaches this server. */
export function createStripeGateway(env: Env) {
  const stripe = env.STRIPE_SECRET_KEY
    ? new Stripe(env.STRIPE_SECRET_KEY, {
        timeout: TIMEOUT_MS,
        maxNetworkRetries: 1,
        httpClient: Stripe.createFetchHttpClient(),
      })
    : null;

  function client() {
    if (!stripe) throw new HttpError(503, "Stripe payment is not available right now.");
    return stripe;
  }

  const gateway: PaymentGateway = {
    isReady: () => stripe !== null,

    async init(order) {
      const callback = `${env.SERVER_URL}/api/payment/stripe`;
      const session = await client().checkout.sessions.create(
        {
          mode: "payment",
          allowed_payment_method_types: ["card"],
          adaptive_pricing: { enabled: false }, // always charge the BDT amount shown on the site
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "bdt",
                unit_amount: Math.round(order.totalAmount * 100), // Stripe counts in poisha
                product_data: {
                  name: order.batchTitle,
                  description: `${order.quantityKg} kg from ${order.farmName}, delivery included`,
                },
              },
            },
          ],
          customer_email: order.buyerEmail,
          client_reference_id: order.tranId,
          metadata: { app: APP },
          expires_at: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60,
          success_url: `${callback}/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${callback}/cancel?tran_id=${order.tranId}`,
        },
        { idempotencyKey: order.tranId },
      );
      if (!session.url) throw new Error("Stripe init failed: no payment page");
      return session.url;
    },

    async check(sessionId) {
      const session = await client().checkout.sessions.retrieve(sessionId, {
        expand: ["payment_intent.latest_charge"],
      });
      const intent = session.payment_intent;
      const charge = intent && typeof intent === "object" ? intent.latest_charge : null;
      const brand = charge && typeof charge === "object" ? charge.payment_method_details?.card?.brand : null;
      return {
        isPaid: session.payment_status === "paid",
        tranId: session.client_reference_id ?? "",
        currency: (session.currency ?? "").toUpperCase(),
        amount: (session.amount_total ?? 0) / 100,
        cardType: `Stripe ${brand?.toUpperCase() ?? "card"}`,
      };
    },
  };

  return {
    ...gateway,

    /** Returns the Checkout Session of a signed webhook event, or null when it is not about this app. */
    readEvent(body: Buffer, signature: string) {
      if (!env.STRIPE_WEBHOOK_SECRET) throw new HttpError(503, "The Stripe webhook is not set up.");
      let event: Stripe.Event;
      try {
        event = client().webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
      } catch (err) {
        if (err instanceof HttpError) throw err;
        throw new HttpError(400, "Invalid Stripe signature");
      }
      if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.expired") return null;
      const session = event.data.object;
      // One Stripe account can serve several projects, and each webhook receives all of their events.
      if (session.metadata?.app !== APP || !session.client_reference_id) return null;
      return { type: event.type, sessionId: session.id, tranId: session.client_reference_id };
    },
  };
}

export type StripeGateway = ReturnType<typeof createStripeGateway>;
