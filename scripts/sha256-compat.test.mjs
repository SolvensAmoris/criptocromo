import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const vectors = readFileSync(
  new URL("../tests/fixtures/sha256-vectors.tsv", import.meta.url),
  "utf8",
).trimEnd().split("\n");

test("Node.js agrees with the Rust shared SHA-256 golden vectors", () => {
  for (const line of vectors) {
    const separator = line.indexOf("\t");
    assert.notEqual(separator, -1, "vector must contain a tab");
    const expected = line.slice(0, separator);
    const input = line.slice(separator + 1);
    const actual = createHash("sha256").update(input, "utf8").digest("hex");
    assert.equal(actual, expected, JSON.stringify(input));
  }
});
