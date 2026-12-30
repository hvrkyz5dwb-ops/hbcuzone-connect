import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { validateStudentEmail, isHbcuDomain, authRedirectUrl } from "@/lib/auth";
import { ShieldCheck, Mail, AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import pluguLogo from "@/assets/plugu-charger-mark.png";
import authCampus from "@/assets/plugu-auth-campus.png.asset.json";
import { POLICY_VERSION, recordPolicyAcceptance } from "@/lib/policy";

import { friendlyError } from "@/lib/friendly-errors";
import { AuthWelcome, ProviderButtons } from "@/components/AuthWelcome";
import { isNativeApp } from "@/lib/native";
import { nativeOAuthSupported, startNativeOAuth } from "@/lib/native-oauth";
import {
  oauthErrorMessage,
  oauthReturnError,
  parseEnabledProviders,
  providerBlocked,
  providerUnavailableMessage,
  visibleProviders,
  type SocialProvider,
} from "@/lib/auth-providers";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Create your PlugU account" },
      {
        name: "description",
        content: "Create your PlugU account with your school-issued email.",
      },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string; mode?: string } => ({
    next: typeof s.next === "string" ? s.next : "",
    mode: typeof s.mode === "string" ? s.mode : "",
  }),
  component: AuthPage,
});

function safeNext(next: string | undefined): string {
  if (!next) return "/";
  // Only allow same-origin relative paths.
  if (!next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

type Mode = "welcome" | "sign-in" | "sign-up" | "forgot";

const OAUTH_POLICY_KEY = "plugu.auth.policyPending";
const OAUTH_NEXT_KEY = "plugu.auth.next";
// Set just before leaving for Apple or Google, so the return trip shows a
// calm "Signing you in" state instead of flashing the welcome screen.
const OAUTH_RETURN_KEY = "plugu.auth.oauthReturn";

function readReturnProvider(): SocialProvider | null {
  try {
    const value = window.sessionStorage.getItem(OAUTH_RETURN_KEY);
    return value === "apple" || value === "google" ? value : null;
  } catch {
    return null;
  }
}

function clearReturnProvider() {
  try {
    window.sessionStorage.removeItem(OAUTH_RETURN_KEY);
  } catch {
    // Storage may be unavailable; nothing to clear then.
  }
}

function AuthPage() {
  const { next, mode: initialMode } = Route.useSearch();
  const navigate = useNavigate();

  // Signed-in students never see this page. Checked post-hydration on
  // purpose: the session lives in browser storage (invisible to SSR), so
  // redirecting in beforeLoad made the client render a different route
  // than the server HTML and React threw a hydration mismatch.
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (!data.session) {
        // Came back from Apple or Google without a session: say why, honestly.
        const provider = readReturnProvider();
        const raw = oauthReturnError(window.location.search, window.location.hash);
        clearReturnProvider();
        if (raw) {
          setErr(oauthErrorMessage(provider, raw));
          window.history.replaceState(null, "", `${window.location.pathname}?next=${encodeURIComponent(safeNext(next))}`);
        }
        setReturning(false);
        return;
      }
      clearReturnProvider();
      let destination = next;
      try {
        const pendingPolicy = window.localStorage.getItem(OAUTH_POLICY_KEY);
        const pendingNext = window.localStorage.getItem(OAUTH_NEXT_KEY);
        if (pendingNext) destination = pendingNext;
        if (pendingPolicy === POLICY_VERSION) {
          await recordPolicyAcceptance();
          window.localStorage.removeItem(OAUTH_POLICY_KEY);
        }
        window.localStorage.removeItem(OAUTH_NEXT_KEY);
      } catch {
        // A failed policy log must never trap a signed-in user on this page.
      }
      if (active) window.location.replace(safeNext(destination));
    });
    return () => {
      active = false;
    };
  }, [next]);

  const [mode, setMode] = useState<Mode>(
    initialMode === "sign-in" ? "sign-in" : initialMode === "sign-up" ? "sign-up" : "welcome",
  );

  // Two kinds of account. Students must hold a verified .edu address;
  // local businesses sign up with any work email and are verified by hand
  // (see /hiring/business) before they can post or contact students.
  const [accountType, setAccountType] = useState<"student" | "business">("student");
  const isBusiness = accountType === "business";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<SocialProvider | null>(null);
  // The phone app shows the site inside an embedded web view, where Google
  // refuses sign-ins. There, Apple and Google run through the system browser
  // sheet, and only in app builds that include it.
  const [nativeShell] = useState<boolean>(
    () => isNativeApp() || /PlugUApp/.test(window.navigator.userAgent),
  );
  const [nativeFlow] = useState<boolean>(() => nativeOAuthSupported());
  const [returning, setReturning] = useState<boolean>(() => readReturnProvider() !== null);
  const [enabledProviders, setEnabledProviders] = useState<Record<SocialProvider, boolean> | null>(
    null,
  );

  // Ask the backend which sign-in methods are switched on, so a method that
  // isn't ready shows an honest message instead of leaving the app.
  useEffect(() => {
    const controller = new AbortController();
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setEnabledProviders(parseEnabledProviders(json)))
      .catch(() => {
        // Unknown availability never blocks a real attempt.
      });
    return () => controller.abort();
  }, []);

  // Returning with the browser's Back button restores this page from memory:
  // release the buttons so nobody is left with a spinner that never ends.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      clearReturnProvider();
      setOauthBusy(null);
      setReturning(false);
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const providers = useMemo(
    () =>
      visibleProviders({
        native: nativeShell,
        nativeFlowSupported: nativeFlow,
        enabled: enabledProviders,
      }),
    [nativeShell, nativeFlow, enabledProviders],
  );

  const emailCheck = useMemo(() => {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) return null;
    if (isBusiness) return null; // business emails aren't school-checked
    return validateStudentEmail(trimmed);
  }, [email, isBusiness]);

  function reset(nextMode: Mode) {
    setErr(null);
    setMsg(null);
    setBusy(false);
    setMode(nextMode);
  }

  function continueAsGuest() {
    if (!agreeTerms) {
      setErr("Accept the Terms of Use and Privacy Policy to continue as a guest.");
      return;
    }
    try {
      window.localStorage.setItem(
        "plugu.guest.policy",
        JSON.stringify({ version: POLICY_VERSION, acceptedAt: new Date().toISOString() }),
      );
    } catch {
      // Guest policy persistence is best effort; the public flow should still continue.
    }
    window.location.href = safeNext(next);
  }

  async function onOAuth(provider: SocialProvider) {
    if (busy || oauthBusy) return;
    setErr(null);
    setMsg(null);
    if (!agreeTerms) {
      setErr("Accept the Terms of Use and Privacy Policy to continue.");
      document.getElementById("auth-consent")?.focus();
      return;
    }
    if (providerBlocked(enabledProviders, provider)) {
      setErr(providerUnavailableMessage(provider));
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setErr("You're offline. Check your connection and try again.");
      return;
    }

    setOauthBusy(provider);
    try {
      window.localStorage.setItem(OAUTH_POLICY_KEY, POLICY_VERSION);
      window.localStorage.setItem(OAUTH_NEXT_KEY, safeNext(next));
      window.sessionStorage.setItem(OAUTH_RETURN_KEY, provider);
    } catch {
      // The OAuth flow can still proceed when browser storage is unavailable.
    }

    if (nativeShell) {
      const outcome = await startNativeOAuth(provider);
      if (!outcome.ok) {
        setOauthBusy(null);
        clearReturnProvider();
        setErr(oauthErrorMessage(provider, outcome.reason));
        return;
      }
      // The session is set; reload so the signed-in check finishes the trip.
      window.location.replace(`/auth?next=${encodeURIComponent(safeNext(next))}`);
      return;
    }

    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setOauthBusy(null);
      clearReturnProvider();
      const raw = result.error instanceof Error ? result.error.message : String(result.error);
      setErr(oauthErrorMessage(provider, raw));
      return;
    }
    if (result.redirected) return;

    clearReturnProvider();
    try {
      await recordPolicyAcceptance();
      window.localStorage.removeItem(OAUTH_POLICY_KEY);
      window.localStorage.removeItem(OAUTH_NEXT_KEY);
    } catch {
      // Policy logging is best effort; the authenticated session can proceed.
    }
    window.location.href = safeNext(next);
  }

  async function onSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    setMsg(null);
    if (!email.trim() || !password) {
      setErr("Enter your email and password.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setBusy(false);
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        setErr("Please verify your email first. Check your inbox for the PlugU confirmation link.");
      } else if (/invalid login credentials/i.test(error.message)) {
        setErr("That email and password don't match. Try again or reset your password.");
      } else {
        setErr(friendlyError(error));
      }
      return;
    }
    // Record the acceptance date + policy version for this sign-in (no-op if
    // the current version is already on file).
    if (agreeTerms) {
      try {
        await recordPolicyAcceptance();
      } catch {
        // The policy record is non-blocking; authentication should still proceed.
      }
    }
    window.location.href = safeNext(next);
  }

  async function onSignUp(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    setMsg(null);

    if (!fullName.trim())
      return setErr(
        isBusiness ? "Enter the owner or representative name." : "Enter your full name.",
      );
    if (isBusiness && !businessName.trim()) return setErr("Enter your business name.");
    const check = isBusiness ? null : validateStudentEmail(email);
    if (check && !check.ok) return setErr(check.reason);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setErr("Enter a valid email address.");
    if (password.length < 8) return setErr("Password must be at least 8 characters.");
    if (!agreeTerms)
      return setErr(
        "Accept the Terms of Use, Privacy Policy, and Community Guidelines to continue.",
      );

    setBusy(true);
    const metadata = isBusiness
      ? {
          account_type: "business",
          full_name: fullName.trim(),
          business_name: businessName.trim(),
          terms_accepted: "true",
          policy_version: POLICY_VERSION,
          policy_accepted_at: new Date().toISOString(),
        }
      : {
          account_type: "student",
          full_name: fullName.trim(),
          school_name: (check as { ok: true; school: { name: string } }).school.name,
          school_domain: (check as { ok: true; domain: string }).domain,
          is_hbcu_student: isHbcuDomain((check as { ok: true; domain: string }).domain),
          terms_accepted: "true",
          policy_version: POLICY_VERSION,
          policy_accepted_at: new Date().toISOString(),
        };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: authRedirectUrl("/auth"),
        data: metadata,
      },
    });
    setBusy(false);
    if (error) {
      setErr(friendlyError(error));
      return;
    }
    if (data.user) {
      // Ledger the acceptance (user id, policy version, timestamp).
      try {
        await recordPolicyAcceptance(data.user.id);
      } catch {
        // Policy logging is best effort and should never block signup completion.
      }
    }
    if (!data.session) {
      setMsg(
        `Almost there — we sent a verification link to ${email.trim().toLowerCase()}. Open it to activate your PlugU account, then sign in.`,
      );
      setMode("sign-in");
      setPassword("");
      return;
    }
    // First launch after account creation: play the cinematic splash and
    // land on Home with the one-time welcome overlay.
    try {
      window.localStorage.setItem("plugu.welcome.pending", "1");
    } catch {
      // Welcome post-signup is best-effort; the app should still proceed without it.
    }

    // Businesses go straight to verification — they can't post or contact
    // students until an admin approves them.
    window.location.href = isBusiness ? "/hiring/business" : safeNext(next);
  }

  async function onForgot(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    setMsg(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setErr("Enter the email on your PlugU account.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: authRedirectUrl("/reset-password"),
    });
    setBusy(false);
    if (error) {
      setErr(friendlyError(error));
      return;
    }
    setMsg("If an account exists for that email, we sent a password reset link.");
  }

  async function resendVerification() {
    if (busy || !email.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: authRedirectUrl("/auth") },
    });
    setBusy(false);
    if (error) setErr(friendlyError(error));
    else setMsg("Verification email resent. Check your inbox.");
  }

  return (
    <main className="relative min-h-screen bg-background text-foreground">
      <img
        src={authCampus.url}
        alt=""
        width="1008"
        height="1792"
        fetchPriority="high"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
        aria-hidden="true"
      />
      <div className="auth-welcome-shade absolute inset-0" aria-hidden="true" />

      {returning ? (
        <div
          role="status"
          aria-live="polite"
          className="view-enter relative z-10 flex min-h-screen flex-col items-center justify-center gap-4 bg-background/70 px-6 text-center backdrop-blur-md"
        >
          <img src={pluguLogo} alt="" className="h-14 w-14 object-contain" />
          <p className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
            Signing you in…
          </p>
        </div>
      ) : mode === "welcome" ? (
        <AuthWelcome
          agreeTerms={agreeTerms}
          busy={busy || oauthBusy !== null}
          err={err}
          msg={msg}
          oauthBusy={oauthBusy}
          onAgreeTerms={setAgreeTerms}
          onCreate={() => reset("sign-up")}
          onGuest={continueAsGuest}
          onOAuth={onOAuth}
          onSignIn={() => reset("sign-in")}
          providers={providers}
        />
      ) : (
        <div
          className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10"
          style={{
            paddingTop: "max(2.5rem, env(safe-area-inset-top))",
            paddingBottom: "max(2.5rem, env(safe-area-inset-bottom))",
          }}
        >
          <div key={mode} className="view-enter w-full max-w-sm rounded-3xl border border-primary/20 bg-background/90 p-6 shadow-[var(--shadow-elegant)] backdrop-blur-xl">
        <button
          type="button"
          onClick={() => reset("welcome")}
          className="tap -ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>
        <div className="flex items-center gap-2">
          <img
            src={pluguLogo}
            alt=""
            className="h-8 w-8 object-contain drop-shadow-[0_0_10px_rgba(244,201,106,0.55)]"
          />
          <p className="text-[10px] tracking-[0.32em] uppercase text-muted-foreground">
            PlugU · Students
          </p>
        </div>
        <h1 className="mt-3 text-2xl font-bold plugu-wordmark">
          {mode === "sign-in" && "Sign in"}
          {mode === "sign-up" && "Create your account"}
          {mode === "forgot" && "Reset your password"}
        </h1>
        <p className="mt-2 text-xs text-muted-foreground">
          {mode === "forgot"
            ? "Enter your PlugU email — we'll send a secure reset link."
            : isBusiness && mode === "sign-up"
              ? "Local businesses hire student Plugs. No .edu needed — we verify your business before you can post."
              : mode === "sign-in"
                ? "Welcome back. Sign in with the email on your PlugU account."
                : "Use your school-issued email. We’ll confirm your school automatically; you can complete your profile later."}
        </p>
        {/* Primary mode switch — returning users (and App Review) must be able
            to reach Sign in immediately, without hunting for a small link. */}
        {mode !== "forgot" && (
          <div
            className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/60 p-1"
            role="tablist"
            aria-label="Sign in or create an account"
          >
            {(
              [
                ["sign-in", "Sign in"],
                ["sign-up", "Create account"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                onClick={() => reset(key)}
                className={`tap rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                  mode === key ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {mode !== "forgot" && (
          <div className="mt-4 border-b border-border pb-4">
            <Check checked={agreeTerms} onChange={setAgreeTerms}>
              I agree to PlugU's{" "}
              <Link to="/terms" className="text-primary underline">
                Terms
              </Link>
              ,{" "}
              <Link to="/privacy" className="text-primary underline">
                Privacy Policy
              </Link>
              ,{" "}
              <Link to="/community-guidelines" className="text-primary underline">
                Guidelines
              </Link>{" "}
              and{" "}
              <Link to="/seller-agreement" className="text-primary underline">
                Marketplace Agreement
              </Link>
              .
            </Check>
            <button
              type="button"
              disabled={!agreeTerms}
              onClick={continueAsGuest}
              className="tap mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-primary bg-primary/10 px-4 text-sm font-bold text-primary disabled:opacity-50"
            >
              Continue as Guest
            </button>
          </div>
        )}

        {mode === "sign-in" && (
          <form onSubmit={onSignIn} className="mt-5 space-y-3">
            <EmailField value={email} onChange={setEmail} />
            <PasswordField
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />

            <Feedback err={err} msg={msg} />
            <button
              type="submit"
              disabled={busy}
              className="tap w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? "Signing in…" : "Sign in"}
            </button>
            {err && /verify your email/i.test(err) && (
              <button
                type="button"
                onClick={resendVerification}
                className="w-full text-xs text-primary underline"
              >
                Resend verification email
              </button>
            )}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => reset("forgot")}
                className="text-xs text-muted-foreground underline"
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => reset("sign-up")}
                className="text-xs text-primary underline"
              >
                Create account
              </button>
            </div>
          </form>
        )}

        {mode === "sign-up" && (
          <form onSubmit={onSignUp} className="mt-5 space-y-3">
            {/* Account type — students verify with .edu, businesses get
                verified by hand and never receive a student badge. */}
            <div
              className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/60 p-1"
              role="radiogroup"
              aria-label="Account type"
            >
              {(
                [
                  ["student", "Student Plug"],
                  ["business", "Local Business"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={accountType === key}
                  onClick={() => {
                    setAccountType(key);
                    setErr(null);
                  }}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    accountType === key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {isBusiness && (
              <Labeled label="Business name">
                <input
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Your business name"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                />
              </Labeled>
            )}

            <Labeled label={isBusiness ? "Owner or representative name" : "Full name"}>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
              />
            </Labeled>
            <EmailField value={email} onChange={setEmail} business={isBusiness} />
            {!isBusiness && emailCheck && !emailCheck.ok && email.includes("@") && (
              <p className="flex items-start gap-1.5 text-[11px] text-destructive">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {emailCheck.reason}
              </p>
            )}
            {!isBusiness && emailCheck && emailCheck.ok && (
              <p className="flex items-center gap-1.5 text-[11px] text-primary">
                <ShieldCheck className="h-3.5 w-3.5" /> Recognized as {emailCheck.school.name}.
              </p>
            )}
            {!isBusiness && (
              <p className="text-[11px] text-muted-foreground">
                No .edu address?{" "}
                <Link to="/request-school-access" className="text-primary underline">
                  Request manual review
                </Link>
                .
              </p>
            )}
            {isBusiness && (
              <p className="text-[11px] text-muted-foreground">
                Next you'll complete business verification — address, phone, website and the
                services you need. Until it's approved you can't post opportunities or contact
                students.
              </p>
            )}
            <PasswordField value={password} onChange={setPassword} autoComplete="new-password" />
            <p className="text-[10px] text-muted-foreground">
              Min 8 characters. Leaked passwords are blocked.
            </p>

            <Feedback err={err} msg={msg} />
            <button
              type="submit"
              disabled={busy || (!isBusiness && !(emailCheck && emailCheck.ok)) || !agreeTerms}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy
                ? "Creating account…"
                : isBusiness
                  ? "Create business account"
                  : "Create student account"}
            </button>
            <button
              type="button"
              onClick={() => reset("sign-in")}
              className="w-full text-xs text-muted-foreground underline"
            >
              Already have an account? Sign in
            </button>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={onForgot} className="mt-5 space-y-3">
            <EmailField value={email} onChange={setEmail} />
            <Feedback err={err} msg={msg} />
            <button
              type="submit"
              disabled={busy}
              className="tap w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? "Sending…" : "Send reset link"}
            </button>
            <button
              type="button"
              onClick={() => reset("sign-in")}
              className="w-full text-xs text-muted-foreground underline"
            >
              Back to sign in
            </button>
          </form>
        )}

        {providers.length > 0 && (mode === "sign-in" || (mode === "sign-up" && !isBusiness)) && (
          <div className="mt-5">
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
              or
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
            </div>
            <div className="mt-4 space-y-2.5">
              <ProviderButtons
                busy={busy || oauthBusy !== null}
                oauthBusy={oauthBusy}
                onOAuth={onOAuth}
                providers={providers}
              />
            </div>
          </div>
        )}

        <button
          onClick={() => navigate({ to: "/" })}
          className="mt-4 w-full text-[11px] text-muted-foreground"
        >
          Back to PlugU
        </button>
          </div>
        </div>
      )}
    </main>
  );
}

function EmailField({
  value,
  onChange,
  business,
}: {
  value: string;
  onChange: (v: string) => void;
  business?: boolean;
}) {
  return (
    <Labeled label={business ? "Business email" : "Student email"}>
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="email"
          required
          autoComplete="email"
          placeholder={business ? "you@yourbusiness.com" : "you@school.edu"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2.5 text-sm"
        />
      </div>
    </Labeled>
  );
}

function PasswordField({
  value,
  onChange,
  autoComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  return (
    <Labeled label="Password">
      <input
        type="password"
        required
        minLength={8}
        autoComplete={autoComplete}
        placeholder={autoComplete === "current-password" ? "Your password" : "At least 8 characters"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
      />
    </Labeled>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    // The box itself stays visually small; the surrounding square gives it a
    // full 44x44pt touch target (Apple HIG / Guideline 4).
    <label className="flex min-h-[44px] items-start gap-1 cursor-pointer">
      <span className="grid h-11 w-11 shrink-0 place-items-center">
        <input
          type="checkbox"
          id="auth-consent"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-label="I agree to the Terms of Use, Privacy Policy, Community Guidelines, and Marketplace Agreement"
          className="h-5 w-5 shrink-0 accent-[var(--plugu-gold)]"
        />
      </span>
      <span className="self-center text-xs leading-relaxed text-muted-foreground">{children}</span>
    </label>
  );
}

function Feedback({ err, msg }: { err: string | null; msg: string | null }) {
  if (!err && !msg) return null;
  return err ? (
    <p
      role="alert"
      className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
    >
      {err}
    </p>
  ) : (
    <p className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
      {msg}
    </p>
  );
}
