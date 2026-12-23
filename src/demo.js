import { audit, summarize } from "./audit.js";
console.log(summarize(audit(Number(process.argv[2] ?? 0))));
