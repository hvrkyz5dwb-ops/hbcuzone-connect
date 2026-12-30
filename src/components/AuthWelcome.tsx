import { Link } from "@tanstack/react-router";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import appleLogo from "@/assets/apple-logo-black.svg.asset.json";

type OAuthProvider = "google" | "apple";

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
      <div className="min-h-[42vh] sm:min-h-[34vh] flex-1" aria-hidden="true" />

      <div className="pb-2">
        <p className="text-4xl font-bold tracking-[0.3em] text-primary">PLUGU</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Get Plugged In.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Your campus. Your connections. Your opportunities.
        </p>

        <div className="mt-8 space-y-3">
          <Button
            type="button"
            onClick={onCreate}
            disabled={busy}
            className="h-14 w-full rounded-2xl border border-primary/60 text-base font-bold text-primary-foreground shadow-[var(--shadow-glow)]"
            style={{ background: "var(--gradient-bronze)" }}
          >
            Create Free Account
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onSignIn}
            disabled={busy}
            className="h-14 w-full rounded-2xl border-primary/70 bg-background/35 text-base font-semibold text-foreground backdrop-blur-md hover:bg-primary/10 hover:text-foreground"
          >
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            Sign in with School Email
          </Button>

          <Button
            type="button"
            onClick={() => onOAuth("apple")}
            disabled={busy}
            className="h-14 w-full rounded-2xl border text-base font-medium hover:opacity-90"
            style={{
              backgroundColor: "var(--provider-apple-background)",
              color: "var(--provider-apple-foreground)",
              borderColor: "var(--provider-apple-background)",
            }}
          >
            {oauthBusy === "apple" ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <img src={appleLogo.url} alt="" width="56" height="56" className="h-14 w-14 shrink-0" />
            )}
            Continue with Apple
          </Button>

          <Button
            type="button"
            onClick={() => onOAuth("google")}
            disabled={busy}
            className="h-14 w-full rounded-2xl border text-base font-medium hover:opacity-90"
            style={{
              backgroundColor: "var(--provider-google-background)",
              color: "var(--provider-google-foreground)",
              borderColor: "var(--provider-google-border)",
            }}
          >
            {oauthBusy === "google" ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <GoogleMark />
            )}
            Continue with Google
          </Button>
        </div>

        <label className="mt-5 flex min-h-11 cursor-pointer items-center justify-center gap-2 text-left text-xs leading-relaxed text-muted-foreground">
          <input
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

        <Button
          type="button"
          variant="ghost"
          onClick={onGuest}
          disabled={busy}
          className="mt-2 min-h-11 w-full text-lg font-semibold text-primary hover:bg-primary/10 hover:text-primary"
        >
          Explore as a Guest
        </Button>

        {err && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-left text-xs text-destructive"
          >
            {err}
          </p>
        )}
        {msg && !err && (
          <p className="mt-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
            {msg}
          </p>
        )}

        <nav aria-label="Legal and support" className="mt-5 flex items-center justify-center gap-3 text-sm text-muted-foreground">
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
