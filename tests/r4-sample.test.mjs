import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("R4 sample contains the target rule path", () => {
  const sample = new URL("./fixtures/r4-drill/rule-path.txt", import.meta.url);
  const actual = readFileSync(sample, "utf8").trimEnd();
  assert.equal(actual, ".agents/rules/runaway.md");
});
