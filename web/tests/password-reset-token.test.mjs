import assert from "node:assert/strict";
import test from "node:test";
import {
  createPasswordResetToken,
  hashPasswordResetToken,
  isValidPasswordResetToken,
} from "../src/lib/password-reset-token.ts";

test("password reset tokens are random URL-safe values stored as SHA-256 hashes", async () => {
  const firstToken = createPasswordResetToken();
  const secondToken = createPasswordResetToken();
  const firstHash = await hashPasswordResetToken(firstToken);

  assert.equal(isValidPasswordResetToken(firstToken), true);
  assert.equal(firstToken.length, 43);
  assert.match(firstHash, /^[a-f0-9]{64}$/);
  assert.notEqual(firstToken, firstHash);
  assert.notEqual(firstToken, secondToken);
  assert.equal(await hashPasswordResetToken(firstToken), firstHash);
});

test("password reset token validation rejects malformed values", () => {
  assert.equal(isValidPasswordResetToken(undefined), false);
  assert.equal(isValidPasswordResetToken("short"), false);
  assert.equal(isValidPasswordResetToken("x".repeat(42)), false);
  assert.equal(isValidPasswordResetToken("x".repeat(43) + "!"), false);
});
