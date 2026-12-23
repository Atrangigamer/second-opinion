// npm run issue-draft -- [seed]. Writes one draft for each finding. It never sends anything.
import { join } from "node:path";
import { audit } from "../src/audit.js";
import { explain } from "../src/explain.js";
import { writeFileAtomic } from "../src/files.js";
import { issueDraft } from "../src/issue.js";

const seed = Number(process.argv[2] ?? 0);
if (!Number.isInteger(seed) || seed < 0) throw new Error("Usage: npm run issue-draft -- [seed], a whole number from 0");
for (const item of explain(audit(seed))) {
  const file = join(process.env.OUTPUT_DIR || "output", `issue-${item.finding.quantity.replaceAll(/[^a-z0-9]+/g, "-")}.md`);
  writeFileAtomic(file, issueDraft(item, seed));
  console.log(file);
}
