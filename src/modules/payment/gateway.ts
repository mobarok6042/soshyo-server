import type { Order } from "../order/order.model.js";

export const PAYMENT_METHODS = ["stripe", "sslcommerz"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** What a gateway says about a payment, in one shape for both gateways. */
export type PaymentCheck = {
  isPaid: boolean;
  tranId: string;
  currency: string;
  amount: number;
  cardType?: string;
};

export type PaymentGateway = {
  isReady: () => boolean;
  /** Starts a payment and returns the page the buyer must be sent to. */
  init: (order: Order, category: string) => Promise<string>;
  /** Asks the gateway about a payment. The reference is a val_id or a Checkout Session id. */
  check: (reference: string) => Promise<PaymentCheck>;
};
