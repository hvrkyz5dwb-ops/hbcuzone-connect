// Native (Capacitor) runtime bootstrap. No-ops on the web.
// Handles: status bar styling, splash hide, Android hardware back button,
// keyboard insets, and a `native` class on <html> for safe-area padding.

let started = false;

async function handleAuthCallback(rawUrl: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return;
  }
  if (url.protocol !== "plugu:") return;

  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));

  // Apple / Google result from the system browser sheet. Accepted only with
  // the one-time code this device issued when the person tapped the button.
  if (rawUrl.startsWith("plugu://oauth-callback")) {
    const { NATIVE_OAUTH_EVENT, closeNativeBrowser, consumeNativeNonce } = await import(
      "@/lib/native-oauth"
    );
    const announce = (detail: { ok: true } | { ok: false; reason: string }) =>
      window.dispatchEvent(new CustomEvent(NATIVE_OAUTH_EVENT, { detail }));
    const trusted = consumeNativeNonce(hash.get("n") ?? url.searchParams.get("n"));
    void closeNativeBrowser();
    if (!trusted) {
      announce({ ok: false, reason: "not_completed" });
      return;
    }
    const failure = url.searchParams.get("error") ?? hash.get("error");
    const access = hash.get("access_token");
    const refresh = hash.get("refresh_token");
    if (failure || !access || !refresh) {
      announce({ ok: false, reason: failure ?? "not_completed" });
      return;
    }
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.auth.setSession({
        access_token: access,
        refresh_token: refresh,
      });
      if (error) throw error;
      announce({ ok: true });
    } catch (error) {
      console.error("[PlugU:auth] native sign-in failed", error);
      announce({ ok: false, reason: "not_completed" });
    }
    return;
  }

  const queryCode = url.searchParams.get("code");
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  const isRecovery = hash.get("type") === "recovery" || url.searchParams.get("type") === "recovery";
  if (!queryCode && (!accessToken || !refreshToken)) return;

  try {
    const { supabase } = await import("@/integrations/supabase/client");
    if (queryCode) {
      const { error } = await supabase.auth.exchangeCodeForSession(queryCode);
      if (error) throw error;
    } else {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken!,
        refresh_token: refreshToken!,
      });
      if (error) throw error;
    }
    window.location.replace(isRecovery ? "/reset-password" : "/auth");
  } catch (error) {
    console.error("[PlugU:auth] native callback failed", error);
    window.location.replace("/auth");
  }
}

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

/**
 * Open this app's entry in the device Settings app so the student can turn a
 * permission back on. On the web there is no OS settings screen, so this is a
 * no-op and callers keep showing their written instructions.
 */
export function openAppSettings(): void {
  if (typeof window === "undefined") return;
  if (!isNativeApp()) return;
  try {
    window.location.href = "app-settings:";
  } catch {
    // The Settings URL is only available on native devices; ignore unsupported browsers.
  }
}

export function nativePlatform(): "ios" | "android" | "web" {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const p = cap?.getPlatform?.();
  return p === "ios" || p === "android" ? p : "web";
}

/**
 * Dismiss the native launch screen. Never throws, never hangs: the plugin
 * call is raced against a short timeout so a wedged bridge can't keep the
 * app stuck on the splash (App Review: iOS 26 freeze on launch).
 */
export async function hideNativeSplash(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await Promise.race([SplashScreen.hide(), new Promise((resolve) => setTimeout(resolve, 1200))]);
  } catch {
    // Splash dismissal is a best-effort native polish feature; it must never block launch.
  }
}

export async function initNative(): Promise<void> {
  if (started || !isNativeApp()) return;
  started = true;

  const platform = nativePlatform();
  document.documentElement.classList.add("native", `native-${platform}`);

  // Hide FIRST — before any other bridge call — so nothing downstream can
  // block the handoff from the launch screen to the web app.
  void hideNativeSplash();
  // Belt and braces: retry once shortly after in case the bridge wasn't
  // ready yet on the first attempt.
  setTimeout(() => {
    void hideNativeSplash();
  }, 1500);

  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    // Style.Dark = light foreground content, legible on the black chrome.
    await StatusBar.setStyle({ style: Style.Dark });
    if (platform === "android") {
      await StatusBar.setBackgroundColor({ color: "#0a0a0a" });
      await StatusBar.setOverlaysWebView({ overlay: true });
    }
  } catch {
    // Status bar styling is optional on unsupported or older native shells.
  }

  try {
    const { Keyboard } = await import("@capacitor/keyboard");
    Keyboard.addListener("keyboardWillShow", (info) => {
      document.documentElement.style.setProperty("--kb-offset", `${info.keyboardHeight}px`);
    });
    Keyboard.addListener("keyboardWillHide", () => {
      document.documentElement.style.setProperty("--kb-offset", "0px");
    });
  } catch {
    // Keyboard inset listeners are graceful enhancements; failure should not block app launch.
  }

  try {
    const { App } = await import("@capacitor/app");
    await App.addListener("appUrlOpen", ({ url }) => {
      void handleAuthCallback(url);
    });
    const launch = await App.getLaunchUrl();
    if (launch?.url) void handleAuthCallback(launch.url);
    App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack && window.history.length > 1) window.history.back();
      else void App.exitApp();
    });
  } catch {
    // App lifecycle callback registration is not required for a hosted web fallback.
  }
}

/** Light haptic tap for primary actions. Silent no-op on web. */
export async function tapHaptic(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Haptics are optional and should never break the user flow.
  }
}
