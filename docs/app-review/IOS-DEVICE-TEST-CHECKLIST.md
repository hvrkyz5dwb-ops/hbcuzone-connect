# PlugU — iPad Air on-device test checklist

Everything in this file is **NOT TESTED**. It can only be marked tested after it
is run on real hardware and the result is reported back.

## Build identifier — confirm before you start

| Field | Value |
| --- | --- |
| Bundle ID | `app.lovable.plugu` |
| Display name | PlugU |
| Marketing version (`MARKETING_VERSION`) | **1.0** |
| Build number (`CURRENT_PROJECT_VERSION`) | **17** |
| Server the shell loads | `https://hbcuzone-connect.lovable.app` |

In Xcode: select the **App** target → **General** → confirm Version `1.0` and
Build `17`. If either differs, you are not testing the build intended for Apple.
Bump the build number only if you re-archive, and tell me the new number.

## Build and install

```bash
git pull
git rm --cached .env        # still pending; .env must not be in the repo
npm ci
npm run build
npx cap sync ios
   open ios/App/App.xcodeproj
```

In Xcode:
1. Target **App** → **Signing & Capabilities** → your team, automatic signing.
2. Connect the iPad Air (11-inch, M3) by cable, trust the Mac.
3. Choose the iPad as the run destination → **Product ▸ Run**.
4. Delete any previously installed PlugU first, so this is a clean install.
5. For the Apple upload: **Product ▸ Archive** → Distribute App → App Store Connect.
   Archive the *same* commit you tested.

## Test matrix — record PASS / FAIL / note for each

### Cold launch and first run
- [ ] NOT TESTED — Static native launch screen appears, no black screen.
- [ ] NOT TESTED — PlugU intro plays once, silently, ends on its own within ~3s.
- [ ] NOT TESTED — **Skip** is visible, tappable, and ends the intro immediately.
- [ ] NOT TESTED — Force quit and relaunch: intro does **not** replay.
- [ ] NOT TESTED — Settings ▸ Accessibility ▸ Motion ▸ Reduce Motion ON: intro is a plain fade, still ends.
- [ ] NOT TESTED — Airplane mode cold launch: app opens, shows an honest retry state, no endless spinner.

### Onboarding and entry
- [ ] NOT TESTED — Onboarding slides advance and go back; Skip works.
- [ ] NOT TESTED — Terms acknowledgement appears and must be accepted.
- [ ] NOT TESTED — **Continue as Guest** enters the app without any account.
- [ ] NOT TESTED — Guest can browse Home, Market, Events, Search, school pages and Map without being bounced to sign-in. HBCUS remains limited to verified HBCU students.

### Sign-in return path (most important native item)
- [ ] NOT TESTED — On a clean install, sign in with `appreview@plugudemo.com` and the reset, production-verified password; the app returns signed in with Talladega College as the verified home campus. The password Apple last received failed and must not be reused without a successful test.
- [ ] NOT TESTED — Google sign-in (if shown) returns into the app, not into Safari, and the session sticks.
- [ ] NOT TESTED — Password reset email link opens the app or a working web page.
- [ ] NOT TESTED — Sign out, then relaunch: app opens signed out, no crash.
- [ ] NOT TESTED — Corrupt/expired session: app returns to sign-in without a loop.

### Apple and Google sign-in in the app (needs a NEW build)

These buttons only appear in a build made after `@capacitor/browser` was added.
On your Mac run `npm install`, then `npm run ios:sync`, then archive a new build
with a higher build number. Older builds keep showing school email only.
Apple must be switched on in the backend first; until then the app shows
neither button (the App Store does not allow Google without Apple).

- [ ] NOT TESTED — Welcome screen shows Continue with Apple and Continue with Google, same size, no scrolling needed.
- [ ] NOT TESTED — Continue with Google opens a browser sheet inside the app (not the embedded page), and after choosing an account the sheet closes and Home shows you signed in.
- [ ] NOT TESTED — Continue with Apple does the same, including "Hide My Email".
- [ ] NOT TESTED — Closing the sheet early returns to the welcome screen with "sign-in was cancelled" and working buttons.
- [ ] NOT TESTED — If the sheet stays on "Returning to PlugU…", tapping **Return to PlugU** finishes sign-in.
- [ ] NOT TESTED — Force quit and relaunch: still signed in.

### School email confirmation

- [ ] NOT TESTED — Create Free Account with a real school address: the app says a verification link was sent and does NOT sign you in.
- [ ] NOT TESTED — Signing in before opening the link shows "Please verify your email first" and **Resend verification email** works.
- [ ] NOT TESTED — After opening the link, sign in: profile shows the right school and Verified Student.

### Orientation and layout
- [ ] NOT TESTED — Portrait: no clipped controls, nothing under the status bar or home indicator.
- [ ] NOT TESTED — Landscape: same, and the bottom bar stays fully visible and tappable.
- [ ] NOT TESTED — Rotate while a sheet/dialog is open: it stays usable and dismissible.
- [ ] NOT TESTED — Keyboard open on a form: the submit button is not covered.
- [ ] NOT TESTED — Larger text (Settings ▸ Display ▸ Text Size): nothing overlaps or truncates badly.

### Market and listings
- [ ] NOT TESTED — Talladega Market shows active listings from real, verified Talladega students; verify their details, photos and seller profiles. Empty or sample-only inventory blocks resubmission.
- [ ] NOT TESTED — Signed in, create a real listing: title, description, price, category, **photo upload from the iPad**.
- [ ] NOT TESTED — The new listing appears in Market and in Search.
- [ ] NOT TESTED — Open the listing: all fields and the photo render.
- [ ] NOT TESTED — Tap the seller: their profile opens with their listings.
- [ ] NOT TESTED — Edit the listing, then delete it; both persist after relaunch.
- [ ] NOT TESTED — Switch campus to a different school: your listing does **not** appear there; switch back, it does.
- [ ] NOT TESTED — Seller dashboard shows Stripe Connect **Live** mode; **Test** mode or **Payouts unavailable** blocks release.

### Safety
- [ ] NOT TESTED — Report a listing: reason list, submit, confirmation.
- [ ] NOT TESTED — Report a profile and a message.
- [ ] NOT TESTED — Block a user: their content disappears, persists after relaunch.
- [ ] NOT TESTED — Unblock from Settings ▸ Blocked users.
- [ ] NOT TESTED — Support contact opens in Settings ▸ Help & Safety.

### Permissions
- [ ] NOT TESTED — Location prompt shows the explanation with **Continue** / **Not Now**.
- [ ] NOT TESTED — Choosing **Not Now** does not block Market, Events or Search.
- [ ] NOT TESTED — Denying location then opening Live Map: manual school selection still works.
- [ ] NOT TESTED — Denying photo access on listing creation: clear message, no crash.
- [ ] NOT TESTED — No permission prompt repeats on every launch.

### Account deletion
- [ ] NOT TESTED — Settings ▸ Delete account is reachable in-app.
- [ ] NOT TESTED — Deletion completes, signs out, and the account cannot sign in again.
- [ ] NOT TESTED — Use a throwaway account, **not** the App Review account.

### Lifecycle
- [ ] NOT TESTED — Background for 5 minutes, return: state intact, no white screen.
- [ ] NOT TESTED — Force quit and relaunch: signed-in state restored.
- [ ] NOT TESTED — Follow an external link out and come back.
- [ ] NOT TESTED — Poor network (Settings ▸ Developer ▸ Network Link Conditioner, 3G): pages still resolve or show a retry.

## What to send me back

For each failure: the checklist line, what you saw, the screen, and whether it
reproduces. Screen recordings of the cold launch and the sign-in return path are
the two most useful.
