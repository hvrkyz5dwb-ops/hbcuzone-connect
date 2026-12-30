// Pure helpers for the social sign-in buttons. Kept free of browser and
// backend imports so the rules can be unit-tested.
export type SocialProvider = "google" | "apple";

export const PROVIDER_LABEL: Record<SocialProvider, string> = {
  apple: "Apple",
  google: "Google",
};

/** Reads which social providers the backend reports as switched on. */
export function parseEnabledProviders(settings: unknown): Record<SocialProvider, boolean> | null {
  if (!settings || typeof settings !== "object") return null;
  const external = (settings as { external?: unknown }).external;
  if (!external || typeof external !== "object") return null;
  const flags = external as Record<string, unknown>;
  return { apple: flags["apple"] === true, google: flags["google"] === true };
}

/** A provider is only blocked when the backend positively says it is off. */
export function providerBlocked(
  enabled: Record<SocialProvider, boolean> | null,
  provider: SocialProvider,
): boolean {
  return enabled !== null && !enabled[provider];
}

export function providerUnavailableMessage(provider: SocialProvider): string {
  const other = provider === "apple" ? "Google" : "Apple";
  return `${PROVIDER_LABEL[provider]} sign-in isn't available yet. Use your school email or ${other}.`;
}

/** Error text a provider left in the address when it sent the person back. */
export function oauthReturnError(search: string, hash: string): string | null {
  for (const part of [search.replace(/^\?/, ""), hash.replace(/^#/, "")]) {
    if (!part) continue;
    const params = new URLSearchParams(part);
    const value = params.get("error_description") ?? params.get("error");
    if (value) return value;
  }
  return null;
}

/** Calm, honest copy for a failed or abandoned social sign-in. */
export function oauthErrorMessage(provider: SocialProvider | null, raw: string): string {
  const m = raw.toLowerCase();
  const name = provider ? PROVIDER_LABEL[provider] : "That";
  if (/cancel|access_denied|denied|closed/.test(m)) return `${name} sign-in was cancelled. Nothing was changed.`;
  if (/popup was blocked/.test(m)) return "Your browser blocked the sign-in window. Allow pop-ups for PlugU and try again.";
  if (/provider|not enabled|unsupported|configured|invalid_client/.test(m) && provider)
    return providerUnavailableMessage(provider);
  if (/timed out|timeout/.test(m)) return `${name} sign-in took too long. Please try again.`;
  if (/failed to fetch|network|offline/.test(m)) return "You're offline. Check your connection and try again.";
  return `${name} sign-in couldn't finish. Please try again.`;
}

/**
 * Which provider buttons a screen may show. The website shows both and
 * explains when one is not ready. The phone app shows a provider only when it
 * can really finish there, and never Google without Apple: the App Store
 * requires Sign in with Apple wherever another provider is offered.
 */
export function visibleProviders(input: {
  native: boolean;
  nativeFlowSupported: boolean;
  enabled: Record<SocialProvider, boolean> | null;
}): SocialProvider[] {
  if (!input.native) return ["apple", "google"];
  if (!input.nativeFlowSupported || !input.enabled?.apple) return [];
  return input.enabled.google ? ["apple", "google"] : ["apple"];
}
