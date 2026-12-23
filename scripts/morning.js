// npm run morning -- <folder>. The folder, or its runs/ and output/, holds a shift log and its round JSON files.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { readJson, writeFileAtomic } from "../src/files.js";
import { morningPage, readShift } from "../src/morning.js";

const folder = process.argv[2];
if (!folder) throw new Error("Usage: npm run morning -- <folder with a shift log>");
const files = [folder, join(folder, "runs"), join(folder, "output")].filter(existsSync)
  .flatMap(dir => readdirSync(dir).map(name => join(dir, name)));
const log = files.filter(file => /^shift-[\dTZ-]+\.log$/.test(basename(file)))
  .sort((a, b) => basename(a).localeCompare(basename(b))).at(-1);
if (!log) throw new Error("No shift log found in that folder");
const id = basename(log, ".log");
const rounds = files.map(file => ({ file, name: basename(file) }))
  .filter(({ name }) => name.startsWith(id + "-r") && name.endsWith(".json"))
  .map(({ file, name }) => ({ ...readJson(file), round: Number(name.slice(id.length + 2, -5)) + 1 }))
  .sort((a, b) => a.round - b.round);
const out = join(process.env.OUTPUT_DIR || "output", id + "-morning.html");
writeFileAtomic(out, morningPage(id, readShift(readFileSync(log, "utf8")), rounds));
console.log(out);
