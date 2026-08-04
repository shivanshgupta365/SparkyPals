import assert from "node:assert/strict";
import test from "node:test";

import {
  isSupportedVaultUnlockPin,
  validateNewVaultPin,
} from "./pin-policy";

test("new vaults require a non-trivial 6–8 digit PIN", () => {
  assert.match(validateNewVaultPin("1234"), /6–8/);
  assert.match(validateNewVaultPin("111111"), /repeating/);
  assert.match(validateNewVaultPin("123456"), /counting/);
  assert.equal(validateNewVaultPin("604927"), "");
});

test("unlock preserves compatibility with existing 4–5 digit vault PINs", () => {
  assert.equal(isSupportedVaultUnlockPin("1234"), true);
  assert.equal(isSupportedVaultUnlockPin("12345"), true);
  assert.equal(isSupportedVaultUnlockPin("604927"), true);
  assert.equal(isSupportedVaultUnlockPin("123"), false);
  assert.equal(isSupportedVaultUnlockPin("123456789"), false);
});
