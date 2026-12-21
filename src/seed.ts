import { randomBytes } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { bootstrap } from "./bootstrap.js";
import { Batch } from "./modules/batch/batch.model.js";
import { Crop } from "./modules/crop/crop.model.js";
import { Order, type Order as OrderData } from "./modules/order/order.model.js";
import { Payment } from "./modules/payment/payment.model.js";
import { User } from "./modules/user/user.model.js";
import { BATCHES, photo, type Buyer } from "./seed-batches.js";
import { dhakaDay } from "./utils/dates.js";

/** Fills an empty database with demo data: npm run seed. It never touches a database that has crops. */

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

const CROPS = [
  { name: "Himsagar Mango", category: "Fruit", season: "May to June", image: photo("1/1b/Himsagar_mangoes_of_West_Bengal.jpg/960px-Himsagar_mangoes_of_West_Bengal.jpg"), description: "A sweet, fibreless mango with deep orange flesh, loved for its short season." },
  { name: "Langra Mango", category: "Fruit", season: "June to July", image: photo("8/8e/Basket_full_of_mangoes_in_rohonpur_market%2C_chapainababagonj%2C_Bangladesh.jpg/960px-Basket_full_of_mangoes_in_rohonpur_market%2C_chapainababagonj%2C_Bangladesh.jpg"), description: "Stays green when ripe, with a strong aroma and a sweet and tangy taste." },
  { name: "Lychee", category: "Fruit", season: "May to June", image: photo("5/5c/Lychee_fruits_and_seed.jpg/960px-Lychee_fruits_and_seed.jpg"), description: "Juicy and fragrant, picked in bunches and best eaten within a few days." },
  { name: "Guava", category: "Fruit", season: "July to October", image: photo("d/d6/Guava_fruit.jpg/960px-Guava_fruit.jpg"), description: "Crisp, mildly sweet guava that keeps well and travels well." },
  { name: "Chinigura Rice", category: "Rice & Grain", season: "November to January", image: photo("b/ba/Rice_grains_%28IRRI%29.jpg/960px-Rice_grains_%28IRRI%29.jpg"), description: "Small, aromatic grains for polao, biryani and payesh." },
  { name: "Tomato", category: "Vegetable", season: "December to March", image: photo("1/15/Bangladeshi_Tomato.jpg/960px-Bangladeshi_Tomato.jpg"), description: "Winter tomatoes, picked ripe and packed in crates on the same day." },
  { name: "Padma Hilsa", category: "Fish", season: "August to October", image: photo("5/51/Ilish_portrait_by_Rezowan.jpg/960px-Ilish_portrait_by_Rezowan.jpg"), description: "River hilsa, packed on ice at the landing station." },
  { name: "Sundarbans Honey", category: "Honey & Dairy", season: "April to June", image: photo("9/95/Honey_jars.jpg/960px-Honey_jars.jpg"), description: "Wild honey collected from the mangrove forest by licensed collectors." },
  { name: "Turmeric", category: "Spice", season: "January to March", image: photo("5/5b/Curcuma_longa_roots.jpg/960px-Curcuma_longa_roots.jpg"), description: "Bright, earthy turmeric root, cleaned and dried in the sun." },
  { name: "Red Chili", category: "Spice", season: "February to April", image: photo("3/34/Red_Chili.jpg/960px-Red_Chili.jpg"), description: "Sun-dried red chilies with a deep color and steady heat." },
] as const;

const ACCOUNTS = {
  admin: { name: "Soshyo Admin", email: "mhossen.dev@gmail.com", role: "user", district: "Dhaka", phone: "01700000001" },
  barind: { name: "Rafiq Islam", email: "operator@soshyo.test", role: "operator", district: "Rajshahi", phone: "01700000002", farmName: "Barind Mango Growers" },
  south: { name: "Shirin Akter", email: "south@soshyo.test", role: "operator", district: "Satkhira", phone: "01700000003", farmName: "Southern Delta Cooperative" },
  waiting: { name: "Jamal Uddin", email: "waiting@soshyo.test", role: "operator", district: "Bogura", phone: "01700000004", farmName: "Karatoa Vegetable Group" },
  buyer: { name: "Nusrat Jahan", email: "user@soshyo.test", role: "user", district: "Dhaka", phone: "01700000005", address: "House 12, Road 5, Dhanmondi" },
  buyer2: { name: "Tanvir Ahmed", email: "tanvir@soshyo.test", role: "user", district: "Chattogram", phone: "01700000006", address: "18 Nasirabad Housing Society" },
} as const;

const ORDER_STATE = {
  open: { status: "confirmed", paymentStatus: "paid" },
  dispatched: { status: "dispatched", paymentStatus: "paid" },
  delivered: { status: "delivered", paymentStatus: "paid" },
  cancelled: { status: "cancelled", paymentStatus: "refund_pending" },
} as const;
const METHODS = ["BKASH-BKash", "VISA-Dutch Bangla", "NAGAD-Nagad"];
const newTranId = () => `SOSH${randomBytes(12).toString("hex")}`;

async function seed() {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("Set SEED_PASSWORD in .env first. The demo accounts use it.");
  const { auth } = await bootstrap();
  if (await Crop.exists({})) throw new Error("This database already has crops. Nothing was changed.");

  for (const account of Object.values(ACCOUNTS)) {
    if (await User.exists({ email: account.email })) continue;
    await auth.api.signUpEmail({ body: { ...account, password } });
  }
  await User.updateOne({ email: ACCOUNTS.admin.email }, { role: "admin" });
  await User.updateMany({ email: { $in: [ACCOUNTS.barind.email, ACCOUNTS.south.email] } }, { isVerified: true });

  const crops = new Map<string, Types.ObjectId>();
  for (const crop of await Crop.create([...CROPS])) crops.set(crop.name, crop._id);

  let count = 0;
  for (const [index, item] of BATCHES.entries()) {
    const farm = ACCOUNTS[item.farm];
    const status = item.status ?? "open";
    const sales = item.sold ?? [];
    const soldKg = sales.reduce((sum, [, kg]) => sum + kg, 0);
    // Posted well before the harvest, and never in the future.
    const postedAt = daysFromNow(Math.min(item.harvestIn - 30, -3) - (BATCHES.length - index) / 10);
    const batch = await Batch.create({
      // Like the form: linked only when the crop is in the admin's list.
      cropId: crops.get(item.crop),
      cropName: item.crop,
      category: item.type,
      title: item.title,
      description: item.description,
      image: item.image,
      district: item.district,
      harvestDate: new Date(dhakaDay(daysFromNow(item.harvestIn))),
      totalKg: item.kg,
      availableKg: item.kg - soldKg,
      pricePerKg: item.price,
      minOrderKg: item.min,
      deliveryCharge: item.delivery,
      status,
      operatorName: farm.name,
      operatorEmail: farm.email,
      farmName: farm.farmName,
      createdAt: postedAt,
    });

    const order = (who: Buyer, kg: number, state: Pick<OrderData, "status" | "paymentStatus">) => {
      const buyer = ACCOUNTS[who];
      return Order.create({
        batchId: batch._id,
        batchTitle: batch.title,
        cropName: batch.cropName,
        image: batch.image,
        harvestDate: batch.harvestDate,
        operatorEmail: batch.operatorEmail,
        farmName: batch.farmName,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        deliveryAddress: buyer.address,
        deliveryDistrict: buyer.district,
        quantityKg: kg,
        pricePerKg: item.price,
        deliveryCharge: item.delivery,
        totalAmount: kg * item.price + item.delivery,
        ...state,
        tranId: newTranId(),
        createdAt: new Date(postedAt.getTime() + DAY),
      });
    };
    const record = (saved: Awaited<ReturnType<typeof order>>, paymentStatus: "VALID" | "FAILED") =>
      Payment.create({
        orderId: saved._id,
        batchId: batch._id,
        tranId: saved.tranId,
        amount: saved.totalAmount,
        status: paymentStatus,
        ...(paymentStatus === "VALID" ? { valId: `SEED-${saved.tranId}`, cardType: METHODS[count % METHODS.length] } : {}),
        buyerEmail: saved.buyerEmail,
        operatorEmail: saved.operatorEmail,
        cropName: saved.cropName,
        createdAt: saved.createdAt,
      });

    for (const [who, kg] of sales) {
      const saved = await order(who, kg, ORDER_STATE[status]);
      await record(saved, "VALID");
      const given = item.reviews?.[who];
      if (given) {
        await Order.updateOne({ _id: saved._id }, { rating: given[0], review: given[1], reviewedAt: daysFromNow(item.harvestIn + 5) });
      }
      count++;
    }
    if (index === BATCHES.length - 1) await record(await order("buyer", 10, { status: "failed", paymentStatus: "unpaid" }), "FAILED");
  }
  console.info(`Added ${CROPS.length} crops, ${BATCHES.length} batches and ${count} paid orders.`);
}

seed()
  .catch((err: unknown) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
