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

import { visibleProviders } from "../lib/auth-providers.ts";
import { nonceMatches } from "../lib/native-oauth.ts";
import { arrivedAccessToken } from "../lib/native-return-capture.ts";

describe("phone app sign-in rules", () => {
  const on = { apple: true, google: true };
  test("the website always offers Apple and Google", () => {
    expect(visibleProviders({ native: false, nativeFlowSupported: false, enabled: null })).toEqual(["apple", "google"]);
  });
  test("an app build without the browser sheet offers neither", () => {
    expect(visibleProviders({ native: true, nativeFlowSupported: false, enabled: on })).toEqual([]);
  });
  test("the app never offers Google while Apple is switched off", () => {
    expect(visibleProviders({ native: true, nativeFlowSupported: true, enabled: { apple: false, google: true } })).toEqual([]);
    expect(visibleProviders({ native: true, nativeFlowSupported: true, enabled: on })).toEqual(["apple", "google"]);
  });
  test("a sign-in result is accepted only with this device's unexpired one-time code", () => {
    const now = 1_000_000;
    expect(nonceMatches(`abc.${now - 1000}`, "abc", now)).toBe(true);
    expect(nonceMatches(`abc.${now - 1000}`, "xyz", now)).toBe(false);
    expect(nonceMatches(`abc.${now - 11 * 60 * 1000}`, "abc", now)).toBe(false);
    expect(nonceMatches(null, "abc", now)).toBe(false);
  });
  test("only a fresh provider return is handed to the app", () => {
    expect(arrivedAccessToken("/auth/native-return", "#access_token=a&refresh_token=b")).toBe("a");
    expect(arrivedAccessToken("/auth/native-return", "")).toBe(null);
    expect(arrivedAccessToken("/auth/native-return", "#code=1")).toBe(null);
    expect(arrivedAccessToken("/auth", "#access_token=a")).toBe(null);
  });
});
