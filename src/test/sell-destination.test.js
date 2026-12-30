import { describe, expect, test } from "bun:test";
import { sellDestination } from "../lib/sell-destination.ts";

describe("Sell button destination", () => {
  test("a guest is asked to sign in", () => {
    expect(sellDestination({ signedIn: false, business: null })).toBe("auth");
  });
  test("a signed-in student without a business enters seller setup", () => {
    expect(sellDestination({ signedIn: true, business: null })).toBe("/seller/onboarding");
  });
  test("an unfinished business continues seller setup", () => {
    expect(sellDestination({ signedIn: true, business: { is_active: false, onboarding_step: 1 } })).toBe("/seller/onboarding");
  });
  test("an approved seller opens the seller dashboard", () => {
    expect(sellDestination({ signedIn: true, business: { is_active: true, onboarding_step: 5 } })).toBe("/seller");
  });
});
