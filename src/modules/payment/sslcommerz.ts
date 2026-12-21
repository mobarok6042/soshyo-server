import type { Env } from "../../config/env.js";
import { HttpError } from "../../utils/http-error.js";
import type { PaymentGateway } from "./gateway.js";

const TIMEOUT_MS = 15_000;

type Validation = {
  status: string;
  tran_id: string;
  amount: string;
  currency: string;
  card_type?: string;
};

/** The two SSLCommerz calls the app needs: start a payment, and check one afterwards. */
export function createSslCommerz(env: Env): PaymentGateway {
  const host = env.SSLCOMMERZ_IS_LIVE ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com";

  function credentials() {
    if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
      throw new HttpError(503, "SSLCommerz payment is not available right now.");
    }
    return { store_id: env.SSLCOMMERZ_STORE_ID, store_passwd: env.SSLCOMMERZ_STORE_PASSWORD };
  }

  return {
    isReady: () => Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD),

    async init(order, category) {
      const callback = (name: string) => `${env.SERVER_URL}/api/payment/${name}`;
      const response = await fetch(`${host}/gwprocess/v4/api.php`, {
        method: "POST",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: new URLSearchParams({
          ...credentials(),
          total_amount: order.totalAmount.toFixed(2),
          currency: "BDT",
          tran_id: order.tranId,
          success_url: callback("success"),
          fail_url: callback("fail"),
          cancel_url: callback("cancel"),
          ipn_url: callback("ipn"),
          cus_name: order.buyerName,
          cus_email: order.buyerEmail,
          cus_phone: order.buyerPhone,
          cus_add1: order.deliveryAddress,
          cus_city: order.deliveryDistrict,
          cus_country: "Bangladesh",
          shipping_method: "NO",
          num_of_item: "1",
          product_name: order.batchTitle,
          product_category: category,
          product_profile: "physical-goods",
        }),
      });
      const data = (await response.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
      if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
        throw new Error(`SSLCommerz init failed: ${data.failedreason ?? response.status}`);
      }
      return data.GatewayPageURL;
    },

    async check(valId) {
      const query = new URLSearchParams({ ...credentials(), val_id: valId, format: "json" });
      const response = await fetch(`${host}/validator/api/validationserverAPI.php?${query}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const result = (await response.json()) as Validation;
      return {
        isPaid: result.status === "VALID" || result.status === "VALIDATED",
        tranId: result.tran_id,
        currency: result.currency,
        amount: Number(result.amount),
        cardType: result.card_type,
      };
    },
  };
}
