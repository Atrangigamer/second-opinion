// A neutral issue text for a person to read, edit and decide on. Nothing here sends it anywhere.
import sources from "../vendor/sources.json" with { type: "json" };

function formulaLine({ formula, expected, source }) {
  const result = Number.isFinite(expected) ? ` = ${Number(expected.toFixed(4))}` : ". The formula gives no value for these inputs";
  return `Published formula: ${formula}${result}. Source: ${source}`;
}

const codeLine = (name, code) => `- ${name}: ${sources.find(({ repo }) => repo.endsWith("/" + name)).lines[code]}`;

export function issueDraft(item, seed) {
  const { finding, inputs, code } = item;
  const answers = Object.entries(finding.worst.values);
  return [
    `# ${finding.quantity}: implementations give different answers`, "",
    "Draft for a person to check. It is not sent automatically. Needs review.", "",
    "The same synthetic inputs, with no patient data:", "", ...Object.entries(inputs).map(([name, value]) => `- ${name}: ${value}`), "",
    "| Implementation | Answer |", "| --- | --- |", ...answers.map(([name, value]) => `| ${name} | ${value} |`), "",
    formulaLine(item), "",
    "Code compared, at a fixed commit:", "", ...answers.map(([name]) => codeLine(name, code)), "",
    "Is this difference intended? If it is, a line in the documentation would help people who switch between implementations.", "",
    `To repeat: \`npm run demo -- ${seed}\``, ""
  ].join("\n");
}
