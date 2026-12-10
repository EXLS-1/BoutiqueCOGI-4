import assert from "node:assert/strict";
import test from "node:test";
import {
  hasClerkSecondFactor,
  requiresClerkSecondFactor,
} from "./clerk-mfa";

test("requires Clerk MFA for privileged role levels 1 through 6", () => {
  for (let level = 1; level <= 6; level += 1) {
    assert.equal(requiresClerkSecondFactor(level), true);
  }
  assert.equal(requiresClerkSecondFactor(7), false);
  assert.equal(requiresClerkSecondFactor(8), false);
  assert.equal(requiresClerkSecondFactor(Number.NaN), false);
});

test("accepts only a completed second factor from Clerk's signed fva claim", () => {
  assert.equal(hasClerkSecondFactor({ fva: [0, 0] }), true);
  assert.equal(hasClerkSecondFactor({ fva: [4, 3600] }), true);
  assert.equal(hasClerkSecondFactor({ fva: [0, null] }), false);
  assert.equal(hasClerkSecondFactor({ fva: [0, -1] }), false);
  assert.equal(hasClerkSecondFactor({ fva: [0, Number.NaN] }), false);
  assert.equal(hasClerkSecondFactor({ fva: [0] }), false);
  assert.equal(hasClerkSecondFactor(null), false);
});
