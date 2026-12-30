import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { oauthReturnError } from "@/lib/auth-providers";
import { arrivedToken } from "@/lib/native-return-capture";
import pluguLogo from "@/assets/plugu-charger-mark.png";

// Shown inside the phone's browser sheet after Apple or Google finishes. It
// hands the fresh session back to the PlugU app and keeps no copy here.
export const Route = createFileRoute("/auth_/native-return")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Returning to PlugU" }, { name: "robots", content: "noindex" }],
  }),
  validateSearch: (s: Record<string, unknown>): { n?: string } =>
    typeof s["n"] === "string" ? { n: s["n"] } : {},
  component: NativeReturn,
});

function NativeReturn() {
  const { n } = Route.useSearch();
  const [link, setLink] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const nonce = n ?? "";
    const providerError = oauthReturnError(window.location.search, window.location.hash);

    function go(target: string) {
      if (!active) return;
      setLink(target);
      window.location.href = target;
    }

    if (!nonce) {
      setFailed(true);
      return;
    }
    if (providerError) {
      setFailed(true);
      go(`plugu://oauth-callback?n=${encodeURIComponent(nonce)}&error=${encodeURIComponent(providerError)}`);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      // Only the exact sign-in that just arrived on this page is handed to the
      // app; a session that already existed here is left untouched.
      if (!session || !arrivedToken || session.access_token !== arrivedToken) {
        setFailed(true);
        go(`plugu://oauth-callback?n=${encodeURIComponent(nonce)}&error=not_completed`);
        return;
      }
      const hash = new URLSearchParams({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        n: nonce,
      });
      // The app owns this session from here; drop the copy in this browser
      // without ending the session on the server.
      try {
        for (const key of Object.keys(window.localStorage)) {
          if (/^sb-.*-auth-token/.test(key)) window.localStorage.removeItem(key);
        }
      } catch {
        // Storage may be unavailable; the hand-off still proceeds.
      }
      go(`plugu://oauth-callback#${hash.toString()}`);
    });
    return () => {
      active = false;
    };
  }, [n]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
      <img src={pluguLogo} alt="" className="h-14 w-14 object-contain" />
      <h1 className="text-xl font-bold">
        {failed ? "Sign-in didn't finish" : "Returning to PlugU…"}
      </h1>
      {!failed && !link && (
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
      )}
      {link ? (
        <a
          href={link}
          className="tap inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground"
        >
          Return to PlugU
        </a>
      ) : (
        failed && (
          <p className="max-w-xs text-sm text-muted-foreground">
            Close this window and try again from the PlugU app.
          </p>
        )
      )}
    </main>
  );
}
