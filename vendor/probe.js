import { anionGap as first } from "./lib0.js";
import { anionGap as second } from "./lib1.js";
import { computeAnionGap as third } from "./lib2.js";
const seed = Number(process.argv[2]);
const rows = [];
for (const potassium of [3, 4, 5]) {
  const sodium = 140 + seed % 7, chloride = 100, bicarbonate = 24;
  const plain = { sodium, chloride, bicarbonate, potassium };
  const mapped = { sodiumMeqL: sodium, chlorideMeqL: chloride, bicarbonateMeqL: bicarbonate, potassiumMeqL: potassium };
  rows.push({ inputs: plain,
    excluded: [first(plain).gap, second(mapped), third(plain).anionGap],
    included: [first({ ...plain, includePotassium:true }).gap, second({ ...mapped, includePotassium:true })] });
}
console.log(JSON.stringify(rows));
