import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.env.OUTPUT_DIR || "output";
const read = name => readFileSync(name,"utf8");
const available = readdirSync(dir, {withFileTypes:true})
  .filter(entry => entry.isFile() && /^[A-Za-z0-9_-]+\.json$/.test(entry.name))
  .map(entry => entry.name);
const requested = process.argv[2];
const file = requested === undefined
  ? available.sort((a,b) => a.localeCompare(b, "en", {numeric:true})).at(-1)
  : available.find(name => name === requested);
if (!file) throw new Error("Choose an existing report filename from the output directory");
const base = file.slice(0,-5);
const data = JSON.parse(read(join(dir,file)));
if (!data.pinned) throw new Error("This older run lacks the pinned comparison");
const sources = JSON.parse(read("vendor/sources.json"));
const log = read(join(process.env.RUNS_DIR || "runs",base+".log"));
const md = read(join(dir,base+".md"));
const esc = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const p = data.pinned;
const rows = p.rows;
const graph = rows.map(({inputs, included, excluded}) => {
  const bars = [...included,excluded[0]].map((n,i)=>`<div class="bar"><span style="width:${100*n/30}%;background:${["#19699c","#c25a2c","#728290"][i]}"></span>${n}</div>`).join("");
  return `<article><b>K input ${inputs.potassium}</b>${bars}</article>`;
}).join("");
const links = sources.map(({url,repo,line})=>`<a href="${esc(url)}#L${line}">${esc(repo)} ↗</a>`).join(" · ");
const clean = data.clean.disagreements.length + data.clean.violations.length;
const report = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Second Opinion | Morning report</title><style>
*{box-sizing:border-box}body{margin:0;background:#f4f4ef;color:#172e3b;font:16px/1.55 system-ui,sans-serif}header{background:#102e3c;color:#fff}
main,header div{max-width:1040px;margin:auto;padding:26px}header div{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
strong{font-size:21px}small{font:600 12px/1.45 monospace;text-transform:uppercase;letter-spacing:1px}header small{color:#9de7d6}
h1{font:normal clamp(31px,5vw,52px)/1.12 Georgia,serif;letter-spacing:-1px;margin:12px 0 20px}h2{font-size:20px;margin:0 0 10px}
section,details{padding:22px;background:white;border:1px solid #d6dedf;border-radius:12px;margin:15px 0}p{margin:8px 0 14px}
a{color:#126391}summary{cursor:pointer;font-weight:bold}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin:20px 0}article{border-left:2px solid #dee5e5;padding-left:14px}
.bar{display:flex;align-items:center;gap:8px;font:600 14px monospace;margin:9px 0}.bar span{height:13px;border-radius:2px}
em{font-style:normal;font-weight:700;color:#994320}article strong{font-size:34px;display:block}footer{padding:20px 0;color:#475b64}
@media(max-width:650px){.grid{grid-template-columns:1fr}main{padding:14px}section{padding:15px}}</style>
<header><div><strong>◈ Second Opinion</strong><small>Omega / Morning report / Seed ${data.seed}</small></div></header>
<main><small>Human review required · Synthetic inputs</small><h1>One flag sends two calculators<br>in opposite directions.</h1>
<p>Three pinned source excerpts agree when potassium is excluded. Two support the optional flag. With it enabled, one subtracts the input and the other adds it. Hold changes for review.</p>
<section><h2>01 &nbsp; Reproduce the difference</h2>
<p>Fixed synthetic inputs &nbsp; Na ${rows[0].inputs.sodium} · Cl ${rows[0].inputs.chloride} · HCO₃ ${rows[0].inputs.bicarbonate}</p>
<b style="color:#19699c">■ medcalc-core on</b> &nbsp; <em>■ clinical-calculators-br on</em> &nbsp; <b style="color:#596873">■ All three off</b>
<div class="grid">${graph}</div><p>Read the exact functions and compare how they implement the flag. These are software outputs, unsuitable for clinical use.</p>${links}</section>
<section><h2>02 &nbsp; Can agreement hide a defect?</h2><p>We deliberately mislabelled pounds as kilograms in all three test paths. Two paths share an implementation. These are separate from the open-source comparison.</p>
<div class="grid"><article><strong>${data.shared.disagreements.length}</strong>disagreements</article><article><strong>${data.shared.violations.length}</strong>failed property checks</article><article><strong>${clean}</strong>clean control failures</article></div>
A vote missed the shared fault. Replaying equivalent inputs in two units exposed it. Counts include repeated checks, not independent defects.</section>
<section><h2>03 &nbsp; Conversion graph</h2>Seeded test loop &nbsp; kg → g → mcg &nbsp; versus &nbsp; kg → mcg &nbsp; <em>${Math.round(data.loops[0].ratio)}× difference</em><p>Inspect all edges before changing a conversion. A loop alone cannot identify which edge is wrong.</p></section>
<details><summary>Omega step log · UTC</summary><pre>${esc(log)}</pre></details>
<details><summary>Regression queue · checked against evidence</summary><pre>${esc(md)}</pre></details>
<details><summary>Replay and inspect evidence</summary><pre>npm run demo -- ${data.seed}\n${esc(JSON.stringify(data,null,2))}</pre></details>
<footer>Local prototype · No automatic changes · See the live SonarQube Cloud dashboard for gate status · No patient data</footer></main></html>`;
writeFileSync(join(dir,base+".html"),report);
console.log(base+".html");


