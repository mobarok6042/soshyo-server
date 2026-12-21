import { randomBytes } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { bootstrap } from "./bootstrap.js";
import type { District } from "./constants/districts.js";
import { Batch } from "./modules/batch/batch.model.js";
import { Crop } from "./modules/crop/crop.model.js";
import { Order, type Order as OrderData } from "./modules/order/order.model.js";
import { Payment } from "./modules/payment/payment.model.js";
import { User } from "./modules/user/user.model.js";
import { dhakaDay } from "./utils/dates.js";

/** Fills an empty database with demo data: npm run seed. It never touches a database that has crops. */

const photo = (path: string) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}`;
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

type Buyer = "buyer" | "buyer2";
type BatchSeed = {
  farm: "barind" | "south";
  crop: (typeof CROPS)[number]["name"];
  title: string;
  description: string;
  district: District;
  harvestIn: number;
  kg: number;
  price: number;
  min: number;
  delivery: number;
  status?: "dispatched" | "delivered" | "cancelled";
  sold?: [Buyer, number][];
  reviews?: Partial<Record<Buyer, [rating: number, review: string]>>;
};

const BATCHES: BatchSeed[] = [
  { farm: "barind", crop: "Himsagar Mango", title: "Rajshahi Himsagar Mango, early harvest", district: "Rajshahi", harvestIn: 158, kg: 2000, price: 120, min: 5, delivery: 150, sold: [["buyer", 20], ["buyer2", 35]], description: "The first Himsagar from our 25 year old trees in Godagari. We pick at first light, sort by hand and pack in ventilated crates with straw between the layers. The fruit arrives firm and ripens at home in three to four days." },
  { farm: "barind", crop: "Langra Mango", title: "Chapainawabganj Langra, orchard picked", district: "Chapainawabganj", harvestIn: 180, kg: 1500, price: 105, min: 10, delivery: 180, sold: [["buyer2", 40]], description: "Langra from a shared orchard of nine families near the Mahananda river. No ripening chemicals are used, so please give the fruit a few days at room temperature after it arrives." },
  { farm: "barind", crop: "Lychee", title: "Dinajpur Lychee, sold in bunches", district: "Dinajpur", harvestIn: 152, kg: 600, price: 260, min: 3, delivery: 200, sold: [["buyer", 6]], description: "Large, thin-skinned lychees from Biral. They are cut in bunches with the leaves on, which keeps them fresh on the road, and sent on the night of picking." },
  { farm: "barind", crop: "Chinigura Rice", title: "New season Chinigura from Dinajpur", district: "Dinajpur", harvestIn: 24, kg: 3000, price: 135, min: 10, delivery: 120, sold: [["buyer", 25], ["buyer2", 50]], description: "Aromatic Chinigura from this winter's Aman harvest. We dry the paddy in the sun, rest it for two weeks and mill it fresh for each delivery. Packed in 5 and 10 kg bags." },
  { farm: "barind", crop: "Tomato", title: "Winter Tomatoes from Godagari", district: "Rajshahi", harvestIn: 16, kg: 1200, price: 38, min: 10, delivery: 100, sold: [["buyer2", 30]], description: "Firm winter tomatoes grown on the high Barind land. We pick them when the color has turned and deliver in 10 kg crates, good for both salad and cooking." },
  { farm: "south", crop: "Sundarbans Honey", title: "Sundarbans Khalisha Flower Honey", district: "Satkhira", harvestIn: 112, kg: 300, price: 950, min: 1, delivery: 100, sold: [["buyer", 2], ["buyer2", 3]], description: "Khalisha blossom honey is the first and lightest honey of the Sundarbans season. Our collectors enter the forest with permits, and the honey is strained through cloth and never heated." },
  { farm: "south", crop: "Turmeric", title: "Sun-dried Turmeric Root from Khulna", district: "Khulna", harvestIn: 45, kg: 500, price: 240, min: 2, delivery: 90, description: "Turmeric that is boiled, dried in the sun for twelve days and polished by hand. It has a strong color and aroma, and it is ready to grind at home." },
  { farm: "south", crop: "Red Chili", title: "Dried Red Chili, river island grown", district: "Barishal", harvestIn: 68, kg: 400, price: 420, min: 1, delivery: 90, sold: [["buyer", 2]], description: "Chilies from the sandy river islands, where the soil gives them a deep color. They are dried on mats for a week and sorted by size before packing." },
  { farm: "south", crop: "Guava", title: "Swarupkathi Guava from the floating market", district: "Pirojpur", harvestIn: 215, kg: 900, price: 55, min: 5, delivery: 130, description: "Crisp guavas from the canal orchards of Swarupkathi. They are picked by boat in the morning and packed the same afternoon." },
  { farm: "south", crop: "Padma Hilsa", title: "Chandpur Hilsa, 900 g to 1.1 kg size", district: "Chandpur", harvestIn: 240, kg: 250, price: 1650, min: 1, delivery: 250, description: "Hilsa landed at Chandpur by the cooperative's own boats after the breeding ban ends. The fish is packed in ice within the hour and sent overnight." },
  { farm: "barind", crop: "Himsagar Mango", title: "Himsagar Gift Crates, 5 kg each", district: "Rajshahi", harvestIn: 162, kg: 40, price: 160, min: 5, delivery: 150, sold: [["buyer", 15], ["buyer2", 25]], description: "Hand-selected Himsagar of matching size in printed wooden crates. This is a small batch from our best six trees, made for sending as a gift." },
  { farm: "south", crop: "Sundarbans Honey", title: "Raw Goran Flower Honey, small batch", district: "Satkhira", harvestIn: 130, kg: 20, price: 880, min: 1, delivery: 100, sold: [["buyer2", 20]], description: "Darker and richer than Khalisha honey, collected later in the season from Goran blossom. Only one collector group brings it out, so the batch is small." },
  { farm: "barind", crop: "Tomato", title: "First Pick Tomatoes of the season", district: "Rajshahi", harvestIn: -2, kg: 500, price: 45, min: 5, delivery: 100, status: "dispatched", sold: [["buyer", 10], ["buyer2", 20]], description: "The first tomatoes of this winter, picked two days ago and on the way to our buyers in Dhaka and Chattogram." },
  { farm: "barind", crop: "Langra Mango", title: "Late Langra of last summer", district: "Chapainawabganj", harvestIn: -165, kg: 800, price: 98, min: 10, delivery: 180, status: "delivered", sold: [["buyer", 30], ["buyer2", 60]], reviews: { buyer: [5, "Sweet, clean and packed with care. The whole family finished them in a week."], buyer2: [4, "Great taste. Two mangoes were a little bruised, the rest were perfect."] }, description: "The last Langra of the previous season from the Mahananda orchards. Every crate was delivered within three days of picking." },
  { farm: "south", crop: "Padma Hilsa", title: "Autumn Hilsa from Chandpur", district: "Chandpur", harvestIn: -70, kg: 150, price: 1500, min: 1, delivery: 250, status: "delivered", sold: [["buyer", 4], ["buyer2", 6]], reviews: { buyer2: [5, "Fresh fish, still cold when it reached Chattogram."] }, description: "Autumn hilsa from the Meghna, landed in the last days before the breeding ban and delivered on ice." },
  { farm: "south", crop: "Guava", title: "Monsoon Guava, lost to flooding", district: "Jhalokathi", harvestIn: -100, kg: 600, price: 50, min: 5, delivery: 130, status: "cancelled", sold: [["buyer", 12]], description: "A guava batch from the low canal orchards. The orchards flooded a week before picking, so the batch was cancelled and all paid orders were marked for a refund." },
];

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
    const crop = CROPS.find(({ name }) => name === item.crop)!;
    const farm = ACCOUNTS[item.farm];
    const status = item.status ?? "open";
    const sales = item.sold ?? [];
    const soldKg = sales.reduce((sum, [, kg]) => sum + kg, 0);
    // Posted well before the harvest, and never in the future.
    const postedAt = daysFromNow(Math.min(item.harvestIn - 30, -3) - (BATCHES.length - index) / 10);
    const batch = await Batch.create({
      cropId: crops.get(crop.name),
      cropName: crop.name,
      category: crop.category,
      title: item.title,
      description: item.description,
      image: crop.image,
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
    if (index === 0) await record(await order("buyer", 10, { status: "failed", paymentStatus: "unpaid" }), "FAILED");
  }
  console.info(`Added ${CROPS.length} crops, ${BATCHES.length} batches and ${count} paid orders.`);
}

seed()
  .catch((err: unknown) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
