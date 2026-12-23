import assert from "node:assert/strict";
import { test } from "node:test";
import { audit } from "../src/audit.js";
import { explain } from "../src/explain.js";
import { issueDraft } from "../src/issue.js";

const packet = audit(0);
const drafts = explain(packet).map(item => issueDraft(item, packet.seed));

test("each finding gets one draft with inputs, every output, the formula and its source", () => {
  assert.equal(drafts.length, 2);
  const [gap, weight] = drafts;
  assert.match(gap, /^# anion gap, potassium included: implementations give different answers$/m);
  assert.match(gap, /sodium: 140/);
  for (const [name, value] of Object.entries(packet.pinned.findings[0].worst.values)) assert.ok(gap.includes(`| ${name} | ${value} |`));
  assert.match(gap, /Published formula: \(sodium \+ potassium\) - \(chloride \+ bicarbonate\) = 21/);
  assert.match(gap, /https:\/\/www\.ncbi\.nlm\.nih\.gov\/books\/NBK539757\//);
  assert.match(weight, /The formula gives no value for these inputs/);
});

test("a draft asks a question, blames nobody and links the exact code", () => {
  for (const draft of drafts) {
    assert.match(draft, /Needs review/);
    assert.match(draft, /not sent automatically/);
    assert.match(draft, /Is this difference intended\?/);
    assert.doesNotMatch(draft, /\b(bug|wrong|incorrect|fault|unsafe)\b/i);
    assert.equal(draft.match(/https:\/\/github\.com\/\S+\/blob\/[0-9a-f]{40}\//g).length, 2);
  }
  assert.match(drafts[1], /anthropometric\.js/);
});
