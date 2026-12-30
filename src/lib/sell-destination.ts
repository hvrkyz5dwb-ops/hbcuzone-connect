// Where the Sell button takes someone. One rule for the bottom bar and Home:
// guests are asked to sign in, an approved seller opens the dashboard, and
// everyone else signed in (no business yet, or an unfinished one) goes to
// seller setup. A signed-in student is never bounced to the sign-in prompt.
export type SellDestination = "auth" | "/seller" | "/seller/onboarding";

export function sellDestination(input: {
  signedIn: boolean;
  business: { is_active: boolean; onboarding_step: number } | null;
}): SellDestination {
  if (!input.signedIn) return "auth";
  const b = input.business;
  if (b && b.is_active && b.onboarding_step >= 5) return "/seller";
  return "/seller/onboarding";
}
