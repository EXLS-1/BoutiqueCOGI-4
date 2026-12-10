import assert from "node:assert/strict";
import test from "node:test";
import { isValidPinFormat } from "./pin-policy";

test("PIN requires 8–64 printable ASCII characters with a letter or digit and punctuation", () => {
  assert.equal(isValidPinFormat("Abcdef1!"), true);
  assert.equal(isValidPinFormat("1!abcdef"), true);
  assert.equal(isValidPinFormat("Abc1!"), false);
  assert.equal(isValidPinFormat("abcdefgh"), false);
  assert.equal(isValidPinFormat("12345678"), false);
  assert.equal(isValidPinFormat(`Abcdef1!${"a".repeat(56)}`), true);
  assert.equal(isValidPinFormat(`Abcdef1!${"a".repeat(57)}`), false);
  assert.equal(isValidPinFormat("Abc def1!"), false);
  assert.equal(isValidPinFormat("Abcdef1!\n"), false);
});
