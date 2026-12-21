/**
 * Published fertilizer doses for Bangladesh, given to the assistant because a language model
 * guesses these numbers badly.
 * AIS = Agriculture Information Service (ais.gov.bd), BAMIS = Bangladesh Agro-Meteorological
 * Information Service (bamis.gov.bd), Krishi Batayon = krishi.gov.bd.
 */
const DECIMALS_PER_BIGHA = 33;

type Grams = number | [number, number];
type FieldDose = { crop: string; source: string; urea: Grams; tsp: Grams; mop: Grams; gypsum?: Grams; zinc?: Grams; boric?: Grams; dungKg?: Grams; timing: string };

// Grams per decimal (dung in kg per decimal).
const FIELD_DOSES: FieldDose[] = [
  { crop: "Wheat", source: "AIS", urea: [600, 700], tsp: [600, 700], mop: [300, 400], gypsum: [400, 500], dungKg: [30, 40], timing: "Everything except urea at the last ploughing. Urea in 3 top dressings." },
  { crop: "Hybrid maize", source: "AIS", urea: [2150, 2350], tsp: [1050, 1210], mop: [800, 950], gypsum: [850, 950], zinc: [50, 60], boric: [33, 38], dungKg: [20, 30], timing: "One third of the urea and everything else at the last ploughing. The rest of the urea in 2 equal parts, 30-40 and 60-70 days after sowing." },
  { crop: "Potato", source: "Krishi Batayon", urea: [1010, 1420], tsp: [490, 610], mop: [1010, 1420], gypsum: [400, 490], dungKg: [32, 40], timing: "Half of the urea and everything else at planting. The rest of the urea 30-35 days after planting." },
  { crop: "Tomato", source: "BAMIS", urea: 1200, tsp: 810, mop: 970, dungKg: 40, timing: "Dung, TSP and about a third of the MoP before planting. Urea in 3 equal parts, 10, 25 and 40 days after transplanting, with the rest of the MoP in the last two." },
  { crop: "Brinjal (eggplant)", source: "BAMIS", urea: 1000, tsp: 700, mop: 700, gypsum: 400, dungKg: 40, timing: "Everything except urea and most of the MoP before planting. The rest in 3 parts: 10-15 days after transplanting, at fruit set and in the middle of the harvest." },
  { crop: "Bottle gourd and sweet pumpkin", source: "BAMIS", urea: 2000, tsp: 1600, mop: 1200, dungKg: 40, timing: "Dung, TSP, half of the MoP and one fifth of the urea when making the pits, 10-15 days before sowing. The rest in 4 equal parts." },
  { crop: "Bitter gourd", source: "BAMIS", urea: 700, tsp: 700, mop: 600, gypsum: 400, dungKg: 80, timing: "Part of the dung, half of the TSP and a third of the MoP in the land, the rest of those in the pits 7-10 days before planting. Urea in parts, starting 10-15 days after transplanting." },
  { crop: "Onion", source: "BAMIS", urea: 970, tsp: 890, mop: 610, gypsum: 440, dungKg: [32, 40], timing: "Half of the urea and MoP and everything else at the last ploughing. The rest in 2 parts, 25 and 50 days after planting." },
  { crop: "Garlic", source: "BAMIS", urea: 800, tsp: 1000, mop: 1000, gypsum: 400, dungKg: 20, timing: "Half of the urea and MoP and everything else before planting. The rest in 2 equal parts, 25 and 50 days after planting." },
  { crop: "Ginger", source: "BAMIS", urea: 1200, tsp: 1100, mop: 1000, gypsum: 500, dungKg: [20, 40], timing: "Dung, TSP, gypsum and half of the MoP before planting. Half of the urea after 50 days, the rest in 2 equal parts after 80 and 100 days." },
  { crop: "Turmeric", source: "BAMIS", urea: 900, tsp: 500, mop: 1000, gypsum: 400, dungKg: 20, timing: "Dung and TSP before planting. Urea and MoP in 3 equal parts after 50, 80 and 110 days." },
  { crop: "Carrot", source: "BAMIS", urea: 500, tsp: 600, mop: 500, gypsum: 600, dungKg: 40, timing: "Mostly at the last ploughing, with about 3 kg each of the urea and MoP 3 weeks after sowing and again 6 weeks after sowing." },
  { crop: "Sweet potato", source: "BAMIS", urea: [650, 700], tsp: [600, 650], mop: [700, 750], dungKg: [32, 40], timing: "Half of the urea and MoP and everything else at the last ploughing. The rest 60 days after planting." },
  { crop: "Sunflower", source: "BAMIS", urea: [730, 810], tsp: [610, 810], mop: [490, 610], gypsum: [490, 690], timing: "Half of the urea and everything else at the last ploughing. The rest of the urea 20-25 and 40-45 days after the seedlings emerge." },
];

const range = (value: Grams, convert: (n: number) => number) =>
  [value].flat().map(convert).join("-");
const perBigha = (grams: Grams) => {
  const kg = (g: number) => (g * DECIMALS_PER_BIGHA) / 1000;
  return `${range(grams, (g) => (kg(g) < 5 ? Math.round(kg(g) * 10) / 10 : Math.round(kg(g))))} kg`;
};

const fieldLines = FIELD_DOSES.map(({ crop, source, urea, tsp, mop, gypsum, zinc, boric, dungKg, timing }) => {
  const amounts = [
    `urea ${perBigha(urea)}`,
    `TSP ${perBigha(tsp)}`,
    `MoP ${perBigha(mop)}`,
    gypsum && `gypsum ${perBigha(gypsum)}`,
    zinc && `zinc sulphate ${perBigha(zinc)}`,
    boric && `boric acid ${perBigha(boric)}`,
    dungKg && `cow dung ${range(dungKg, (kg) => kg * DECIMALS_PER_BIGHA)} kg`,
  ];
  return `- ${crop}: ${amounts.filter(Boolean).join(", ")}. ${timing} (${source})`;
});

export const FERTILIZER_DOSES = `Per bigha of 33 decimals. For 1 acre multiply by 3, for 1 hectare multiply by 7.5, and round the result.
- Boro rice, varieties under 150 days such as BRRI dhan28: urea 35 kg, TSP 12 kg, MoP 20 kg, gypsum 15 kg, zinc sulphate 1.5 kg. Urea in 3 equal parts, everything else at the last ploughing. (AIS)
- Boro rice, varieties over 150 days such as BRRI dhan29: urea 40 kg, TSP or DAP 13 kg, MoP 22 kg, gypsum 15 kg, zinc sulphate 1.5 kg. (AIS)
- Boro rice in haor areas: urea 27 kg, TSP or DAP 12 kg, MoP 22 kg, gypsum 8 kg. (AIS)
- Any rice: if DAP replaces TSP, use 5 kg less urea per bigha. (AIS)
${fieldLines.join("\n")}

Per tree or plant:
- Mango, planting pit: dung 22 kg, urea 150 g, TSP 550 g, MoP 300 g, gypsum 300 g, zinc sulphate 60 g. Full-grown bearing tree, per year: dung 50 kg, urea 2 kg, TSP 1 kg, MoP 500 g, gypsum 500 g, zinc sulphate 25 g, in 2 parts: May-June and September-October. (BAMIS)
- Litchi, full-grown bearing tree, per year: dung 15 kg, urea 2 kg, TSP 3.5 kg, MoP 2 kg, gypsum 260 g, zinc sulphate 60 g. (BAMIS)
- Jackfruit, per year. Age 1-3: dung 15 kg, urea 200 g, TSP 200 g, MoP 175 g. Age 4-6: 20 kg, 300 g, 275 g, 225 g. Age 7-10: 22.5 kg, 400 g, 350 g, 275 g. Age 11-15: 25 kg, 500 g, 450 g, 325 g. Over 15: 30 kg, 600 g, 800 g, 625 g. (BAMIS)
- Lime, per year in 3 parts. Age 1-2: dung 15 kg, urea, TSP and MoP 150-200 g each. Age 3-5: 20 kg, urea 400 g, TSP 300 g, MoP 300 g. Age 6 and over: 25 kg, urea 500 g, TSP 400 g, MoP 400 g. (BAMIS)
- Papaya, per plant: dung 15 kg, TSP 500 g, gypsum 250 g, zinc sulphate 20 g and boric acid 20 g in the pit 15-20 days before planting. Urea 400-500 g and MoP 450-500 g in total: 50 g of each every month from one month after planting, doubled once it flowers. (BAMIS)
- Banana, per plant: urea 500-600 g, TSP 400 g, MoP 600 g, gypsum 200-300 g. (BAMIS)
- Pineapple, per plant: dung 290-310 g, urea 30-36 g, TSP 10-15 g, MoP 25-30 g, gypsum 10-15 g. (BAMIS)

The table has only these crops: Boro rice, ${FIELD_DOSES.map(({ crop }) => crop.toLowerCase()).join(", ")}, mango, litchi, jackfruit, lime, papaya, banana and pineapple.`;
