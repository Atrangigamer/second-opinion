import { anionGap as first, idealBodyWeightDevine as firstWeight } from "./lib0.js";
import { anionGap as second, idealBodyWeightDevine as secondWeight } from "./lib1.js";
import { computeAnionGap as third } from "./lib2.js";
const seed = Number(process.argv[2]);
// Seed 0 keeps the inputs of the checked-in evidence. Other seeds vary the inputs, repeating every 140.
const sodium = 140 + seed % 7, chloride = 100 + seed * 2 % 5, bicarbonate = 24 - seed % 4;
const gap = [3, 4, 5].map(potassium => {
  const plain = { sodium, chloride, bicarbonate, potassium };
  const mapped = { sodiumMeqL: sodium, chlorideMeqL: chloride, bicarbonateMeqL: bicarbonate, potassiumMeqL: potassium };
  return { inputs: plain,
    excluded: [first(plain).gap, second(mapped), third(plain).anionGap],
    included: [first({ ...plain, includePotassium:true }).gap, second({ ...mapped, includePotassium:true })] };
});
// The published formula starts at 60 inches (152.4 cm), so both sides of that line are compared.
const weight = [130, 140, 160, 180].flatMap(base => ["female", "male"].map(sex => {
  const heightCm = base + seed % 10;
  return { inputs: { heightCm, sex }, values: [firstWeight(heightCm, sex), secondWeight({ heightCm, sex })] };
}));
console.log(JSON.stringify({ gap, weight }));
