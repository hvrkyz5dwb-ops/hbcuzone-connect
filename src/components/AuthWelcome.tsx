import { Link } from "@tanstack/react-router";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import appleLogo from "@/assets/apple-logo-black.svg.asset.json";

import type { SocialProvider } from "@/lib/auth-providers";

type OAuthProvider = SocialProvider;

type AuthWelcomeProps = {
  agreeTerms: boolean;
  busy: boolean;
  err: string | null;
  msg: string | null;
  oauthBusy: OAuthProvider | null;
  onAgreeTerms: (value: boolean) => void;
  onCreate: () => void;
  onGuest: () => void;
  onOAuth: (provider: OAuthProvider) => void;
  onSignIn: () => void;
  providers: OAuthProvider[];
};

export function AuthWelcome({
  agreeTerms,
  busy,
  err,
  msg,
  oauthBusy,
  onAgreeTerms,
  onCreate,
  onGuest,
  onOAuth,
  onSignIn,
  providers,
}: AuthWelcomeProps) {
  return (
    <section
      aria-label="Welcome to PlugU"
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-md flex-col justify-end px-5 text-center"
      style={{
        paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
        paddingTop: "max(1.5rem, env(safe-area-inset-top))",
      }}
    >
      <div className="min-h-24 flex-1" aria-hidden="true" />

      <div className="view-enter pb-2">
        <p className="text-3xl font-bold [text-shadow:0_2px_14px_var(--background)] sm:text-4xl tracking-[0.3em] text-primary">PLUGU</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground [text-shadow:0_2px_14px_var(--background)] sm:text-5xl">
          Get Plugged In.
        </h1>
        <p className="mt-2 text-base leading-relaxed text-foreground/85 [text-shadow:0_1px_10px_var(--background)]">
          Your campus. Your connections. Your opportunities.
        </p>

        <div className="mt-6 space-y-2.5">
          <Button
            type="button"
            onClick={onCreate}
            disabled={busy}
            className="h-12 w-full rounded-2xl border border-primary/60 text-[17px] font-bold text-primary-foreground shadow-[var(--shadow-glow)] transition-transform duration-150 active:scale-[0.98]"
            style={{ background: "var(--gradient-bronze)" }}
          >
            Create Free Account
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onSignIn}
            disabled={busy}
            className="h-12 w-full rounded-2xl border-primary/70 bg-background/35 text-[17px] font-semibold text-foreground backdrop-blur-md transition-transform duration-150 hover:bg-primary/10 hover:text-foreground active:scale-[0.98]"
          >
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            Sign in with School Email
          </Button>

          <ProviderButtons
            busy={busy}
            oauthBusy={oauthBusy}
            onOAuth={onOAuth}
            providers={providers}
          />
        </div>

        <label className="mt-4 flex min-h-11 cursor-pointer items-center justify-center gap-2 text-left text-xs leading-relaxed text-muted-foreground">
          <input
            id="auth-consent"
            type="checkbox"
            checked={agreeTerms}
            onChange={(event) => onAgreeTerms(event.target.checked)}
            aria-label="I agree to the Terms of Use, Privacy Policy, Community Guidelines, and Marketplace Agreement"
            className="h-5 w-5 shrink-0 accent-[var(--plugu-gold)]"
          />
          <span>
            I agree to the{" "}
            <Link to="/terms" className="text-primary underline underline-offset-2">
              Terms
            </Link>
            ,{" "}
            <Link to="/privacy" className="text-primary underline underline-offset-2">
              Privacy Policy
            </Link>
            ,{" "}
            <Link to="/community-guidelines" className="text-primary underline underline-offset-2">
              Guidelines
            </Link>{" "}
            and{" "}
            <Link to="/seller-agreement" className="text-primary underline underline-offset-2">
              Marketplace Agreement
            </Link>
            .
          </span>
        </label>

        {err && (
          <p
            role="alert"
            className="mt-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-left text-xs text-destructive"
          >
            {err}
          </p>
        )}
        {msg && !err && (
          <p className="mt-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
            {msg}
          </p>
        )}

        <Button
          type="button"
          variant="ghost"
          onClick={onGuest}
          disabled={busy}
          className="mt-1 min-h-11 w-full text-[17px] font-semibold text-primary transition-transform duration-150 hover:bg-primary/10 hover:text-primary active:scale-[0.98]"
        >
          Explore as a Guest
        </Button>

        <nav aria-label="Legal and support" className="mt-2 flex items-center justify-center gap-3 text-sm text-muted-foreground">
          <Link to="/terms" className="tap py-2 hover:text-foreground">
            Terms
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/privacy" className="tap py-2 hover:text-foreground">
            Privacy
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/support" className="tap py-2 hover:text-foreground">
            Support
          </Link>
        </nav>
      </div>
    </section>
  );
}

export function ProviderButtons({
  busy,
  oauthBusy,
  onOAuth,
  providers,
}: {
  busy: boolean;
  oauthBusy: OAuthProvider | null;
  onOAuth: (provider: OAuthProvider) => void;
  providers: OAuthProvider[];
}) {
  // Apple and Google follow each brand's own button rules: equal size, the
  // official marks, white-on-dark for Apple, Google's dark theme.
  const shape =
    "h-12 w-full rounded-2xl border transition-transform duration-150 hover:opacity-90 active:scale-[0.98]";
  return (
    <>
      {providers.includes("apple") && (
      <Button
        type="button"
        onClick={() => onOAuth("apple")}
        disabled={busy}
        aria-busy={oauthBusy === "apple"}
        className={`${shape} gap-0 pl-0 pr-6 text-[20px] font-medium`}
        style={{
          backgroundColor: "var(--provider-apple-background)",
          color: "var(--provider-apple-foreground)",
          borderColor: "var(--provider-apple-background)",
        }}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center" aria-hidden="true">
          {oauthBusy === "apple" ? (
            <Loader2 className="animate-spin" style={{ width: 20, height: 20 }} />
          ) : (
            <img src={appleLogo.url} alt="" width="48" height="48" className="h-12 w-12" />
          )}
        </span>
        Continue with Apple
      </Button>
      )}

      {providers.includes("google") && (
      <Button
        type="button"
        onClick={() => onOAuth("google")}
        disabled={busy}
        aria-busy={oauthBusy === "google"}
        className={`${shape} gap-2.5 px-3 text-[17px] font-medium`}
        style={{
          backgroundColor: "var(--provider-google-background)",
          color: "var(--provider-google-foreground)",
          borderColor: "var(--provider-google-border)",
        }}
      >
        {oauthBusy === "google" ? (
          <Loader2 className="animate-spin" aria-hidden="true" style={{ width: 18, height: 18 }} />
        ) : (
          <GoogleMark />
        )}
        Continue with Google
      </Button>
      )}
    </>
  );
}

function GoogleMark() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ width: 18, height: 18 }}
    >
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}
