import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidEmail,
  isValidPhone,
  isValidUuid,
  normalizeEmail,
  validateChatMessage,
  validateHelpRequest,
  validatePassword,
  validateRegistration,
} from "../lib/validation";

test("isValidUuid accepts standard UUIDs and rejects PostgREST filter injection", () => {
  assert.equal(isValidUuid("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isValidUuid(" 550E8400-E29B-41D4-A716-446655440000 "), true);
  assert.equal(isValidUuid(""), false);
  assert.equal(isValidUuid(null), false);
  assert.equal(isValidUuid("not-a-uuid"), false);
  assert.equal(
    isValidUuid("550e8400-e29b-41d4-a716-446655440000,or(id.neq.0)"),
    false
  );
  assert.equal(isValidUuid("1 OR 1=1"), false);
});

test("normalizeEmail and isValidEmail handle whitespace, casing, and length limits", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
  assert.equal(isValidEmail("user@example.com"), true);
  assert.equal(isValidEmail("invalid-email"), false);
  assert.equal(isValidEmail("user@"), false);
  assert.equal(isValidEmail(`${"a".repeat(250)}@example.com`), false);
});

test("isValidPhone validates realistic numbers and rejects malformed strings", () => {
  assert.equal(isValidPhone("+91 98765 43210"), true);
  assert.equal(isValidPhone("(555) 123-4567"), true);
  assert.equal(isValidPhone("123456"), false);
  assert.equal(isValidPhone("abc-def-ghij"), false);
});

test("validatePassword enforces full complexity and max length", () => {
  assert.equal(validatePassword("StrongP@ss1"), null);
  assert.match(validatePassword("short") ?? "", /8 characters/i);
  assert.match(validatePassword("alllower1!") ?? "", /uppercase/i);
  assert.match(validatePassword("ALLUPPER1!") ?? "", /lowercase/i);
  assert.match(validatePassword("NoDigits!!") ?? "", /digit/i);
  assert.match(validatePassword("NoSymbol12") ?? "", /special symbol/i);
  assert.match(
    validatePassword(`A1!${"a".repeat(130)}`) ?? "",
    /128 characters/i
  );
});

test("validateRegistration validates all required fields", () => {
  const valid = {
    name: "Asha Kumar",
    email: "asha@example.com",
    phone: "+91 9876543210",
    country: "India",
    role: "both",
    password: "StrongP@ss1",
    confirmPassword: "StrongP@ss1",
    terms: true,
  };

  assert.equal(validateRegistration(valid), null);
  assert.ok(validateRegistration({ ...valid, name: "A" }));
  assert.ok(validateRegistration({ ...valid, role: "admin" }));
  assert.ok(validateRegistration({ ...valid, phone: "invalid" }));
  assert.ok(validateRegistration({ ...valid, confirmPassword: "DifferentP@ss1" }));
  assert.ok(validateRegistration({ ...valid, terms: false }));
});

test("validateHelpRequest checks bounds and numeric edge cases", () => {
  const valid = {
    title: "Need school books",
    category: "Education",
    description: "Need support purchasing textbooks for the upcoming academic year.",
    amount: "2500",
    location: "Hyderabad, India",
  };

  assert.equal(validateHelpRequest(valid), null);
  assert.equal(validateHelpRequest({ ...valid, amount: "" }), null);
  assert.ok(validateHelpRequest({ ...valid, title: "Hi" }));
  assert.ok(validateHelpRequest({ ...valid, category: "Invalid Category" }));
  assert.ok(validateHelpRequest({ ...valid, description: "Too short" }));
  assert.ok(validateHelpRequest({ ...valid, amount: "-10" }));
  assert.ok(validateHelpRequest({ ...valid, amount: "Infinity" }));
  assert.ok(validateHelpRequest({ ...valid, amount: "2000000000" }));
});

test("validateChatMessage enforces non-empty and max length", () => {
  assert.equal(validateChatMessage("Hello, how can I help?"), null);
  assert.ok(validateChatMessage("   "));
  assert.ok(validateChatMessage("x".repeat(3001)));
});
