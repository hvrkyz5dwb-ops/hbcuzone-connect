import { describe, expect, test } from "bun:test";
import {
  oauthErrorMessage,
  oauthReturnError,
  parseEnabledProviders,
  providerBlocked,
} from "../lib/auth-providers.ts";

describe("social sign-in rules", () => {
  test("a provider the backend reports as off is blocked with an honest message", () => {
    const enabled = parseEnabledProviders({ external: { google: true, apple: false, email: true } });
    expect(providerBlocked(enabled, "apple")).toBe(true);
    expect(providerBlocked(enabled, "google")).toBe(false);
  });

  test("an unreadable provider list never blocks a real sign-in attempt", () => {
    expect(parseEnabledProviders(null)).toBe(null);
    expect(providerBlocked(null, "apple")).toBe(false);
  });

  test("a returned provider error is read from the query or the hash", () => {
    expect(oauthReturnError("?error=access_denied", "")).toBe("access_denied");
    expect(oauthReturnError("", "#error=server_error&error_description=Unsupported+provider")).toBe("Unsupported provider");
    expect(oauthReturnError("?next=%2F", "")).toBe(null);
  });

  test("a cancelled sign-in is never reported as success or as a fault", () => {
    expect(oauthErrorMessage("google", "Sign in was cancelled")).toBe("Google sign-in was cancelled. Nothing was changed.");
    expect(oauthErrorMessage("apple", "Unsupported provider: provider is not enabled")).toBe(
      "Apple sign-in isn't available yet. Use your school email or Google.",
    );
  });
});
