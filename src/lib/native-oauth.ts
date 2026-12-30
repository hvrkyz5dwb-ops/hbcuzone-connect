// Apple and Google sign-in for the phone app. The app shows the site in an
// embedded web view, where Google refuses sign-ins, so the provider page opens
// in the system browser sheet instead and hands the session back to the app
// through the plugu:// link, tied to a one-time code only this device knows.
import type { SocialProvider } from "@/lib/auth-providers";
import { NATIVE_RETURN_PATH } from "@/lib/native-return-capture";

const NONCE_KEY = "plugu.native.oauthNonce";
const NONCE_TTL_MS = 10 * 60 * 1000;
export const NATIVE_OAUTH_EVENT = "plugu:native-oauth";
export const NATIVE_CALLBACK_PREFIX = "plugu://oauth-callback";

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
};

function capacitor(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** True only in an app build that ships the system browser sheet. */
export function nativeOAuthSupported(): boolean {
  const cap = capacitor();
  return !!cap?.isNativePlatform?.() && !!cap.isPluginAvailable?.("Browser");
}

export function nonceMatches(stored: string | null, received: string | null, now: number): boolean {
  if (!stored || !received) return false;
  const [value, issued] = stored.split(".");
  if (!value || !issued) return false;
  const issuedAt = Number(issued);
  if (!Number.isFinite(issuedAt) || now - issuedAt > NONCE_TTL_MS) return false;
  return value === received;
}

function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Reads and clears the pending one-time code; true when the link carries it. */
export function consumeNativeNonce(received: string | null): boolean {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(NONCE_KEY);
    window.localStorage.removeItem(NONCE_KEY);
  } catch {
    return false;
  }
  return nonceMatches(stored, received, Date.now());
}

function hasPendingNonce(): boolean {
  try {
    return window.localStorage.getItem(NONCE_KEY) !== null;
  } catch {
    return false;
  }
}

export type NativeOAuthResult = { ok: true } | { ok: false; reason: string };

/**
 * Opens the provider in the system browser sheet and resolves when the app
 * receives the result, or when the person closes the sheet.
 */
export async function startNativeOAuth(provider: SocialProvider): Promise<NativeOAuthResult> {
  const { Browser } = await import("@capacitor/browser");
  const nonce = newNonce();
  try {
    window.localStorage.setItem(NONCE_KEY, `${nonce}.${Date.now()}`);
  } catch {
    return { ok: false, reason: "storage unavailable" };
  }
  const origin = window.location.origin;
  const params = new URLSearchParams({
    provider,
    redirect_uri: `${origin}${NATIVE_RETURN_PATH}?n=${nonce}`,
    state: nonce,
  });

  return new Promise<NativeOAuthResult>((resolve) => {
    let settled = false;
    let finished: { remove: () => Promise<void> } | undefined;
    const finish = (result: NativeOAuthResult) => {
      if (settled) return;
      settled = true;
      window.removeEventListener(NATIVE_OAUTH_EVENT, onResult);
      void finished?.remove();
      resolve(result);
    };
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent<NativeOAuthResult>).detail;
      finish(detail);
    };
    window.addEventListener(NATIVE_OAUTH_EVENT, onResult);
    Browser.addListener("browserFinished", () => {
      // Closed by the person before a result arrived.
      if (hasPendingNonce()) {
        consumeNativeNonce(null);
        finish({ ok: false, reason: "Sign in was cancelled" });
      }
    })
      .then((handle) => {
        finished = handle;
        return Browser.open({ url: `${origin}/~oauth/initiate?${params.toString()}` });
      })
      .catch((error: unknown) => {
        consumeNativeNonce(null);
        finish({ ok: false, reason: error instanceof Error ? error.message : "could not open" });
      });
  });
}

export async function closeNativeBrowser(): Promise<void> {
  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.close();
  } catch {
    // Already closed, or not supported on this platform.
  }
}
