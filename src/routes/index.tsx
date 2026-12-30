import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search, ArrowRight, ChevronRight, Megaphone, BadgeCheck, AlertCircle, SlidersHorizontal,
  Utensils, Scissors, Sparkles, Shirt, Car, BookOpen, Camera, Palette, Music, BedDouble,
  CalendarDays, MapPin, RadioTower, Map as MapIcon, Briefcase, Newspaper, Crown, RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PullToRefresh } from "@/components/PullToRefresh";
import { PersonalizedHome } from "@/components/home/HomeSections";
import { HeroCarousel } from "@/components/HeroCarousel";
import { CampusBar } from "@/components/campus/CampusBar";
import { useCampusScope, useCampusSchoolId } from "@/hooks/use-campus-scope";
import { LookingForSheet } from "@/components/LookingForSheet";
import { useProfile } from "@/hooks/use-profile";
import { useEffect, useState } from "react";
import { useSession } from "@/hooks/use-session";
import { OnboardingExperience } from "@/components/OnboardingExperience";
import {
  hasSeenIntro,
  markIntroSeen,
  FIRST_FEED_EVENT,
  consumeFeedStaggerPending,
} from "@/lib/first-launch";
import { categoryLabel, formatPrice, type PriceType } from "@/lib/categories";
import { useMarketplace } from "@/hooks/use-listings";
import { useCampusEvents } from "@/hooks/use-campus";
import { useMyBusiness } from "@/hooks/use-business";
import { useHbcusVerification } from "@/hooks/use-hbcus-verification";
import { isAppReviewEmail } from "@/lib/auth";
import { sellDestination } from "@/lib/sell-destination";
import type { ListingWithExtras } from "@/lib/listings-db";
import type { CampusEvent } from "@/lib/campus-db";
import { requestAuthentication } from "@/components/RequireAuthPrompt";
import campusBackdrop from "@/assets/plugu-campus-neutral.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PlugU — Connecting Campus" },
      { name: "description", content: "The campus marketplace + utility app for students at schools across the U.S. and their local communities. Find goods, services, events, rides, and deals on or near campus." },
      { property: "og:title", content: "PlugU — Connecting Campus" },
      { property: "og:description", content: "Plug in. Stand out. Stay connected." },
       { property: "og:type", content: "website" },
       { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

/**
 * Branded boot state. Replaces the old blank black screen so a slow network
 * never looks like a broken launch, and offers a manual escape hatch to
 * sign-in after 5s (App Review 2.1(a): the user can never be trapped).
 */
function EntryLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 2500);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div
      className="min-h-screen bg-background grid place-items-center px-8 text-center"
      role="status"
      aria-live="polite"
    >
      <div>
        <p className="text-[26px] font-black tracking-[0.24em]" style={{ color: "var(--plugu-gold)" }}>
          PLUGU
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          {slow ? "Still connecting…" : "Starting up…"}
        </p>
        {slow && (
          <div className="mt-6 flex flex-col items-center gap-2">
            <Link
              to="/auth"
              search={{ next: "/", mode: "" } as never}
              aria-label="Continue to sign in or create an account"
              className="tap inline-flex h-11 items-center justify-center rounded-full px-7 text-sm font-bold text-black"
              style={{ background: "var(--gradient-bronze)" }}
            >
              Continue
            </Link>
            <button
              type="button"
              aria-label="Try loading PlugU again"
              onClick={() => window.location.reload()}
              className="tap inline-flex h-11 items-center justify-center rounded-full border border-border px-7 text-sm font-semibold text-muted-foreground"
            >
              Try again
            </button>
            <div className="mt-1 flex items-center gap-4 text-[11px] text-muted-foreground underline">
              <Link to="/terms" aria-label="Read the Terms of Use">Terms</Link>
              <Link to="/privacy" aria-label="Read the Privacy Policy">Privacy</Link>
              <Link to="/support" aria-label="Get support">Support</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


function Home() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session, loading } = useSession();
  const [lookingOpen, setLookingOpen] = useState(false);
  // SSR/prerender and the first client render must agree: both paint the
  // blank shell until hydration, since session/intro state only exists in
  // the browser. Without this gate React throws a hydration mismatch.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  // The global cinematic is mounted by __root after React is ready. New guests
  // see onboarding once, then can browse Home without creating an account.
  const [guestIntro, setGuestIntro] = useState(false);
  useEffect(() => {
    if (loading) return;
    if (session) return;
    try {
      if (!hasSeenIntro()) {
        setGuestIntro(true);
      }
    } catch (err) {
      // Storage blocked / navigation raced: never strand the guest.
      console.error("[PlugU:entry] guest onboarding failed", err);
      setGuestIntro(false);
    }
  }, [loading, session, navigate]);

  function finishGuestIntro() {
    markIntroSeen();
    setGuestIntro(false);
  }

  // One-time animated feed entrance after the coach-mark tour finishes:
  // the welcome lands, then featured businesses & events stagger in.
  const [feedStagger, setFeedStagger] = useState(false);
  useEffect(() => {
    const trigger = () => {
      if (consumeFeedStaggerPending()) setFeedStagger(true);
    };
    trigger();
    window.addEventListener(FIRST_FEED_EVENT, trigger);
    return () => window.removeEventListener(FIRST_FEED_EVENT, trigger);
  }, []);
  useEffect(() => {
    if (!feedStagger) return;
    const t = window.setTimeout(() => setFeedStagger(false), 1500);
    return () => window.clearTimeout(t);
  }, [feedStagger]);

  if (!hydrated || loading) {
    return <EntryLoading />;
  }
  if (!session && guestIntro) return <OnboardingExperience onComplete={finishGuestIntro} />;

  return (
    <AppShell title="PLUGU">
      {/* Real refresh: refetch the live queries feeding this screen. */}
      <PullToRefresh onRefresh={async () => { await queryClient.refetchQueries({ type: "active" }); }}>

      <CampusBar variant="compact" />

      {/* Search opens the real search screen; the filter control opens Explore's filters. */}
      <section className="mt-2.5 px-4 sm:px-5">
        <div className="grid h-12 grid-cols-[minmax(0,1fr)_auto] items-stretch overflow-hidden rounded-xl border border-border bg-card">
          <button
            type="button"
            onClick={() => navigate({ to: "/search" })}
            aria-label="Search PlugU"
            className="tap flex min-w-0 items-center gap-3 rounded-l-xl px-3.5 text-left text-[15px] text-muted-foreground"
          >
            <Search className="h-[18px] w-[18px] shrink-0" style={{ color: "var(--plugu-gold)" }} aria-hidden="true" />
            <span className="truncate">Find your plug...</span>
          </button>
          <Link
            to="/market"
            aria-label="Filter the marketplace"
            className="tap relative grid w-12 shrink-0 place-items-center rounded-r-xl before:absolute before:inset-y-2.5 before:left-0 before:w-px before:bg-border"
          >
            <SlidersHorizontal className="h-[18px] w-[18px]" style={{ color: "var(--plugu-gold)" }} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <CampusBanner />

      <CategoryRail />

      <div className={feedStagger ? "fse fse-d1" : undefined}>
        <TrendingListings />
      </div>

      <div className={feedStagger ? "fse fse-d2" : undefined}>
        <WhatsHappenin />
      </div>

      <VerificationBanner />

      {/* Ask the campus for something specific (real request, signed-in only). */}
      <section className="mt-7 px-4 sm:px-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Can't find it?</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Post a request and let sellers come to you.</p>
          </div>
          <button
            type="button"
            onClick={() => (session ? setLookingOpen(true) : requestAuthentication())}
            className="tap inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-bold text-primary"
          >
            <Megaphone className="h-4 w-4" aria-hidden="true" /> Post a Request
          </button>
        </div>
      </section>
      <LookingForSheet open={lookingOpen} onClose={() => setLookingOpen(false)} />

      <PersonalizedHome />

      <div className={feedStagger ? "fse fse-d5" : undefined}>
        <SellCta />
      </div>

      <div className="mt-7">
        <HomeHeading title="Learn and level up" />
        <HeroCarousel />
      </div>

      {/* Campus safety & community standards — always one tap from Home */}
      <SafetyStandards />

      <MoreLinks />

      </PullToRefresh>
    </AppShell>
  );
}

function HomeHeading({ title, to, caption }: { title: string; to?: "/market" | "/events"; caption?: string }) {
  return (
    <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 px-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="truncate text-[21px] font-bold leading-tight tracking-tight">{title}</h2>
        {caption && <p className="mt-0.5 truncate text-xs text-muted-foreground">{caption}</p>}
      </div>
      {to && (
        <Link
          to={to}
          aria-label={`See all: ${title}`}
          className="tap inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary"
        >
          See all <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

/**
 * Campus banner. The photo is PlugU's neutral campus backdrop: no
 * school-specific imagery is authorized yet, so every campus shows the same
 * honest fallback rather than a picture implying a particular school.
 */
function CampusBanner() {
  return (
    <section className="mt-3 px-4 sm:px-5" aria-label="Your campus marketplace">
      <div className="relative isolate h-[184px] overflow-hidden rounded-2xl border border-border sm:h-[280px]">
        <img
          src={campusBackdrop.url}
          alt=""
          width={1200}
          height={744}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_35%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(100deg, rgba(5,5,5,0.94) 0%, rgba(5,5,5,0.78) 38%, rgba(5,5,5,0.28) 68%, rgba(5,5,5,0.05) 100%)",
          }}
        />
        <div className="flex h-full max-w-[19rem] flex-col justify-center p-5 sm:max-w-md sm:p-8">
          <h1 className="text-[25px] font-bold leading-[1.1] tracking-tight text-on-media sm:text-[40px]">
            Your campus.
            <br />
            Your Marketplace.
          </h1>
          <Link
            to="/campus"
            search={{}}
            className="tap mt-4 inline-flex h-11 w-fit items-center rounded-xl px-5 text-sm font-bold text-black"
            style={{ background: "var(--gradient-bronze)" }}
          >
            Explore campus
          </Link>
        </div>
      </div>
    </section>
  );
}

// Labels follow the founder's Home design; every key is a real marketplace
// category, so each tile opens live listings filtered to it.
const HOME_CATEGORIES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "food", label: "Food", icon: Utensils },
  { key: "hair", label: "Haircuts", icon: Scissors },
  { key: "nails", label: "Beauty", icon: Sparkles },
  { key: "clothing", label: "Clothing", icon: Shirt },
  { key: "rides", label: "Rides", icon: Car },
  { key: "tutoring", label: "Tutoring", icon: BookOpen },
  { key: "photo", label: "Photography", icon: Camera },
  { key: "design", label: "Design", icon: Palette },
  { key: "music", label: "Music", icon: Music },
  { key: "dorm", label: "Dorm", icon: BedDouble },
];

function CategoryRail() {
  return (
    <nav aria-label="Marketplace categories" className="mt-4">
      <ul className="flex gap-2.5 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
        {HOME_CATEGORIES.map((c) => {
          const Icon = c.icon;
          return (
            <li key={c.key} className="shrink-0">
              <Link
                to="/market"
                search={{ category: c.key }}
                className="tap flex h-[84px] w-[82px] flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
              >
                <Icon className="h-6 w-6" strokeWidth={1.6} style={{ color: "var(--plugu-gold)" }} aria-hidden="true" />
                <span className="max-w-full truncate px-1 text-[13px] font-medium">{c.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function VerificationBanner() {
  const { profile } = useProfile();
  if (!profile) return null;
  if (profile.verification_status === "verified" && profile.school_id) return null;
  return (
    <section className="mt-7 px-4 sm:px-5">
      <Link
        to="/request-school-access"
        className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-left"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            {profile.verification_status === "rejected"
              ? "School verification denied"
              : "Verify your school to unlock everything"}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Your <span className="text-foreground">@{profile.school_domain ?? "school"}</span> domain isn't in our verified registry yet — request access here.
          </p>
        </div>
        <span className="shrink-0 text-primary text-sm">→</span>
      </Link>
    </section>
  );
}

function StatePanel({
  text, children,
}: { text: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 sm:px-5">
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-5 text-center">
        <p className="text-sm text-muted-foreground">{text}</p>
        {children && <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{children}</div>}
      </div>
    </div>
  );
}

const panelPrimary = "tap inline-flex h-11 items-center rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground";
const panelSecondary = "tap inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-4 text-xs font-semibold text-foreground";

function ListingCard({ l }: { l: ListingWithExtras }) {
  const cover = l.images.find((image) => /^https?:\/\//i.test(image.url))?.url;
  const sellerName = l.seller?.display_name ?? l.seller?.username ?? "Student seller";
  const verified = l.seller?.verification_status === "verified";
  return (
    <Link
      to="/checkout/$listingId"
      params={{ listingId: l.id }}
      className="tap block min-w-0 overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
    >
      <div className="aspect-[4/3] bg-secondary">
        {cover && <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </div>
      <div className="p-3">
        <p className="truncate text-[15px] font-semibold">{l.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
          <span className="font-bold" style={{ color: "var(--plugu-gold)" }}>
            {formatPrice(l.price_cents, (l.price_type as PriceType) ?? "fixed")}
          </span>
          {" · "}
          {categoryLabel(l.category)}
        </p>
        <p className="mt-1 flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
          <span className="truncate">{sellerName}</span>
          {verified && (
            <>
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="sr-only">Verified student</span>
            </>
          )}
        </p>
      </div>
    </Link>
  );
}

/**
 * Trending = the selected campus's live listings ordered by real saves.
 * Nothing is seeded: a campus with no listings shows an honest empty state.
 */
function TrendingListings() {
  const { session } = useSession();
  const { business } = useMyBusiness();
  const navigate = useNavigate();
  const { schoolIds, campusName } = useCampusSchoolId();
  const scoped = schoolIds.length > 0;
  const { data, isPending, isError, refetch, isFetching } = useMarketplace({
    sort: "popular",
    limit: 4,
    campus_scope: scoped ? "mine" : "all",
    ...(scoped ? { school_ids: schoolIds } : {}),
  });
  const startSelling = () => {
    const dest = sellDestination({ signedIn: !!session, business });
    if (dest === "auth") requestAuthentication();
    else navigate({ to: dest });
  };
  return (
    <section className="mt-7" aria-label="Trending on campus">
      <HomeHeading title="Trending on campus" to="/market" caption={scoped ? campusName : "Every PlugU campus"} />
      {isPending ? (
        <div className="grid grid-cols-2 gap-3 px-4 sm:px-5" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="aspect-[4/4.1] animate-pulse rounded-xl border border-border bg-card" />
          ))}
        </div>
      ) : isError ? (
        <StatePanel text="Listings couldn't load. Check your connection and try again.">
          <button type="button" onClick={() => refetch()} disabled={isFetching} className={panelSecondary}>
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Retry
          </button>
        </StatePanel>
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-4 sm:px-5">
          {data.map((l) => <ListingCard key={l.id} l={l} />)}
        </div>
      ) : (
        <StatePanel text={scoped ? `No listings at ${campusName} yet. Be the first to post one.` : "No listings are live right now."}>
          <button type="button" onClick={startSelling} className={panelPrimary}>Start selling</button>
          <Link to="/market" className={panelSecondary}>Browse the marketplace</Link>
        </StatePanel>
      )}
    </section>
  );
}

function EventCard({ e }: { e: CampusEvent }) {
  const start = new Date(e.starts_at);
  return (
    <Link
      to="/campus"
      search={{ event: e.id }}
      className="tap grid min-h-[104px] grid-cols-[112px_minmax(0,1fr)_auto] items-stretch overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
    >
      <div className="grid place-items-center bg-secondary">
        {e.cover_url ? (
          <img src={e.cover_url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="text-center leading-none" style={{ color: "var(--plugu-gold)" }}>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.18em]">
              {start.toLocaleDateString([], { month: "short" })}
            </span>
            <span className="mt-1 block text-3xl font-black">{start.getDate()}</span>
          </span>
        )}
      </div>
      <div className="min-w-0 self-center px-3.5 py-3">
        <p className="line-clamp-2 text-[15px] font-bold leading-snug">{e.title}</p>
        <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {start.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} ·{" "}
          {start.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
        </p>
        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{e.location}</span>
          {e.rsvp_count > 0 && <span className="shrink-0"> · {e.rsvp_count} going</span>}
        </p>
      </div>
      <ChevronRight className="mr-3 h-5 w-5 self-center text-primary" aria-hidden="true" />
    </Link>
  );
}

/** Upcoming events for the selected campus, straight from the live events feed. */
function WhatsHappenin() {
  const { session } = useSession();
  const navigate = useNavigate();
  const { schoolIds, campusName } = useCampusSchoolId();
  const scoped = schoolIds.length > 0;
  const { data, isPending, isError, refetch, isFetching } = useCampusEvents();
  const now = Date.now();
  const upcoming = (data ?? []).filter((e) => new Date(e.starts_at).getTime() >= now).slice(0, 3);
  return (
    <section className="mt-8" data-tour="events" aria-label="What’s happenin’">
      <HomeHeading title="What’s happenin’" to="/events" />
      {isPending ? (
        <div className="px-4 sm:px-5" aria-hidden="true">
          <div className="h-[104px] animate-pulse rounded-xl border border-border bg-card" />
        </div>
      ) : isError ? (
        <StatePanel text="Events couldn't load. Check your connection and try again.">
          <button type="button" onClick={() => refetch()} disabled={isFetching} className={panelSecondary}>
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Retry
          </button>
        </StatePanel>
      ) : upcoming.length > 0 ? (
        <ul className="grid gap-3 px-4 sm:grid-cols-2 sm:px-5">
          {upcoming.map((e) => <li key={e.id} className="min-w-0"><EventCard e={e} /></li>)}
        </ul>
      ) : (
        <StatePanel text={scoped ? `Nothing is on the calendar at ${campusName} yet.` : "No upcoming events have been posted yet."}>
          <button
            type="button"
            onClick={() => (session ? navigate({ to: "/promote" }) : requestAuthentication())}
            className={panelPrimary}
          >
            Post an event
          </button>
          <Link to="/events" className={panelSecondary}>Browse events</Link>
        </StatePanel>
      )}
    </section>
  );
}

function SellCta() {
  const { session } = useSession();
  const { business } = useMyBusiness();
  const dest = sellDestination({ signedIn: !!session, business });
  const isSeller = dest === "/seller";
  return (
    <section className="mt-7 px-4 sm:px-5">
      <Link
        to={dest === "auth" ? "/seller/onboarding" : dest}
        onClick={(event) => {
          // Only guests are asked to sign in; a signed-in student without a
          // business goes straight into seller setup.
          if (dest === "auth") { event.preventDefault(); requestAuthentication(); }
        }}
        className="tap group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-primary/40 p-4"
        style={{ background: "var(--gradient-bronze)" }}
      >
        <div className="min-w-0">
          <p className="text-sm font-bold text-black">
            {isSeller ? "Open your seller dashboard" : business ? "Finish your seller setup" : "Sell on PlugU"}
          </p>
          <p className="mt-0.5 text-xs text-black/75">
            {isSeller
              ? "Manage your listings, bookings and orders."
              : "Turn your skill or hustle into campus income."}
          </p>
        </div>
        <ArrowRight className="h-4 w-4 text-black transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </section>
  );
}

function MoreLinks() {
  const { session } = useSession();
  const { profile } = useProfile();
  const { verified: hbcuStudent } = useHbcusVerification();
  // HBCUS is for verified HBCU students only; everyone else never sees a door
  // that would just bounce them back here.
  const canAccessHbcus = hbcuStudent || isAppReviewEmail(profile?.email ?? session?.user?.email ?? "");
  const items: { to: "/pulse" | "/map" | "/hub" | "/news" | "/hbcus"; label: string; icon: LucideIcon }[] = [
    { to: "/pulse", label: "PlugU Now", icon: RadioTower },
    { to: "/map", label: "Campus map", icon: MapIcon },
    { to: "/hub", label: "Money & career", icon: Briefcase },
    { to: "/news", label: "News center", icon: Newspaper },
    ...(canAccessHbcus ? [{ to: "/hbcus" as const, label: "HBCUS", icon: Crown }] : []),
  ];
  return (
    <section className="mb-6 mt-8 px-4 sm:px-5">
      <p className="mb-2 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">More on PlugU</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((i) => {
          const Icon = i.icon;
          return (
            <Link
              key={i.to}
              to={i.to}
              className="tap flex min-h-[52px] min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 transition-colors hover:border-primary/40"
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} style={{ color: "var(--plugu-gold)" }} aria-hidden="true" />
              <span className="truncate text-[13px] font-medium">{i.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Campus Safety and Community Standards — PlugU's safety tools are part of
 * the Home experience, not buried in settings. Every link here is a real,
 * working screen.
 */
function SafetyStandards() {
  const { campusName } = useCampusScope();
  const { profile } = useProfile();
  const items = [
    { to: "/safety" as const, label: "Safety Center", hint: "How reporting and moderation work" },
    { to: "/community-guidelines" as const, label: "Community Standards", hint: "What's allowed on campus" },
    { to: "/blocked" as const, label: "Blocked students", hint: "Review and unblock" },
    { to: "/support" as const, label: "Contact support", hint: "Reach the PlugU team" },
  ];
  return (
    <section className="mt-8 px-4 sm:px-5">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-[10px] uppercase tracking-[0.24em]" style={{ color: "var(--plugu-gold)" }}>
          Campus safety
        </p>
        <h2 className="mt-1 text-base font-bold">Safety and community standards at {campusName}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Students only, verified by school email. Report or block anyone, any time — reported
          content disappears from your feed immediately.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {items.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              onClick={(event) => {
                if (!profile && i.to === "/blocked") { event.preventDefault(); requestAuthentication(); }
              }}
              className="tap flex min-h-[56px] flex-col justify-center rounded-2xl border border-border bg-background px-3 py-2"
            >
              <span className="text-xs font-semibold">{i.label}</span>
              <span className="text-[10px] text-muted-foreground">{i.hint}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
