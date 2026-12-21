# Soshyo (server)

The API of Soshyo, a farm-to-home harvest pre-order platform for Bangladesh. Verified farmer groups sell an upcoming harvest by the kilo, buyers pre-order and pay online, and an admin runs the platform.

Website code: https://github.com/mobarok6042/soshyo-client

## Built with

Express 5, TypeScript, MongoDB with Mongoose, BetterAuth (with its JWT plugin), Stripe Checkout (test mode), SSLCommerz sandbox, Google Gemini (`@google/genai`), Cloudinary and Zod.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in. MongoDB must be a replica set, which every Atlas cluster is.
3. `npm run seed` fills an empty database with demo data.
4. `npm run dev` starts the API on http://localhost:5000.

## Payments

The buyer chooses Stripe or SSLCommerz. A method is offered only when its keys are set.

The Stripe webhook is optional. It listens at `/api/payment/stripe/webhook` for `checkout.session.completed` and `checkout.session.expired`, and confirms a payment even if the buyer closes the tab.

The SSLCommerz sandbox did not accept connections from servers outside Bangladesh when tested in December 2026, so on Vercel use Stripe. SSLCommerz works when the server runs in Bangladesh.

## Structure

Every feature has its own folder in `src/modules` (crop, batch, order, payment, ai, user, stats, upload) with a route, controller and service, plus a Mongoose model where it has data.

## API

| Route | Access |
| --- | --- |
| `GET /api/crops`, `GET /api/batches`, `GET /api/batches/:id` | Public |
| `POST /api/orders`, `GET /api/orders/my`, `PATCH /api/orders/my/:tranId/review`, `GET /api/payments/my`, `GET /api/buyer/stats`, `POST /api/ai/chat` | User |
| `POST/PATCH/DELETE /api/batches`, `PATCH /api/batches/:id/status`, `POST /api/ai/describe` | Verified operator |
| `POST /api/account/password` (first password of a Google account) | Any logged-in user |
| `GET /api/batches/:id/orders`, `GET /api/operator/batches`, `GET /api/operator/stats` | Operator |
| `POST/PATCH/DELETE /api/crops`, `GET /api/admin/*`, `PATCH /api/admin/users/:id/verify` | Admin |
| `GET /api/payment/methods` | Public: the payment methods that are set up |
| `POST /api/payment/success`, `fail`, `cancel`, `ipn` | Called by SSLCommerz |
| `GET /api/payment/stripe/success`, `cancel`, `POST /api/payment/stripe/webhook` | Called by Stripe |

`GET /api/batches` takes `search`, `category`, `district`, `sort` (`price-asc`, `price-desc`, `harvest-soon`), `page` and `limit`.

## How it stays correct

- The price is always calculated on the server.
- A payment counts only after the server looks it up at Stripe or with the SSLCommerz Validation API, and the amount and currency match the order.
- The available kilos go down with one atomic, conditional update inside a transaction, so a batch is never oversold. A buyer who pays too late gets `refund_pending`.
- Only the buyer of a delivered order can rate it. Reviews are part of the order, and a farm's average comes from an aggregation.
