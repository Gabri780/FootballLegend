# Pitfalls Research

**Domain:** Mobile F2P text-based football life-simulator (BitLife-style, cross-platform iOS + Android)
**Researched:** 2026-05-19
**Confidence:** HIGH for legal/IP, monetization, store policy, performance, save/migration. MEDIUM for spectator-match design and content-scale numbers (genre-anecdotal). LOW where noted.

## Critical Pitfalls

> These are pitfalls that, if hit late, force rewrites, store removals, or content trashing. Address them by design from day one.

---

### Pitfall 1: Real club/league/player names leak from dev into a public store build

**What goes wrong:**
The team builds the football world using real names ("Real Madrid", "Mbappé", "Premier League") for realistic dev-time iteration. Before public release, the rename layer is incomplete or buggy: a few real strings survive in event copy, screenshots, internal IDs that get logged, marketing builds, or TestFlight/internal-track APKs. A trademark holder (a club, a league, FIFPRO, or a single player's lawyer) files a takedown. The store removes the app or freezes the listing. In the worst case (image of identifiable player + commercial use), a Brazilian-style class-action precedent applies — 450+ players already won R$5,000 per player per game version against EA Sports.

**Why it happens:**
- Devs underestimate the surface area: it isn't just team names. It's player names, kit colors, club crests, stadium names, manager names, country squad lists, real fixture dates, real transfer fees, and even AI-generated lookalike text descriptions ("the tall Norwegian striker from Manchester").
- Devs assume "we'll do a rename pass at the end" without separating data from text from logic. Real strings end up baked into event branches, achievement copy, and analytics events.
- The "Manchester United vs. Sports Interactive" lawsuit shows that *even using only the name without the badge* triggers litigation — clubs claim trademark control over their name in the video-game category, regardless of badge use. The Spotify "Royal Madrid" naming pattern is **not a documented safe-harbor** — it's an editorial nickname unrelated to commercial likeness law.
- FIFPRO does NOT cover every player. Ibrahimović and Bale publicly stated they never consented. Even a license deal with FIFPRO would not protect against individual player suits.

**How to avoid:**
1. **Data-driven world from day one.** All clubs, leagues, players, stadiums, kits, badges, countries live in a single content DB (JSON/SQLite). No real string anywhere in code, copy, events, or assets — only IDs.
2. **Two name sets, one switch.** Maintain `realNames.json` (dev only, gitignored or behind a build flag) and `fictionalNames.json` (always shipped). The fictional set is the **default and only** set in release builds. A build-time check fails the CI if `realNames.json` is present in a release artifact.
3. **Generic-but-evocative naming convention** like PES did ("MD White" for Real Madrid, "PM Black White" for Juventus, "GA Blue Whites" for Deportivo). City + kit color is the legally safest pattern. Avoid puns on real names ("Real Madrid" → "Royal Madrid") — those still risk passing-off claims.
4. **No real player likenesses ever.** No photos, no caricatures, no AI portraits of identifiable players. Text descriptors must avoid identifying real players ("Norwegian striker born 2000 at City" is identifiable).
5. **No real fixture data, no real transfer fees, no real shirt numbers tied to real players.** Calendar shape (Aug-May, 38 matches, knockouts in spring) is fine; specific dates with real opponents are not.
6. **Trademark sweep before each store submission.** Grep the bundle, the asset catalog, analytics events, push-notification copy, App Store screenshots, and store description for any real entity name. Automate this as a CI step.
7. **No mod support / no user-imported team packs at launch.** The SI/Sega lawsuit was amended to include mod-enabling — Man Utd argued SI "encouraged and benefited from" community mods that re-added real names. Don't open this door.

**Warning signs:**
- Devs casually typing real names into event-branch copy because "we'll fix it later."
- The rename layer is described as a "find and replace pass" rather than a typed mapping table.
- Designers reference real players by name in design docs that get copy-pasted into game copy.
- Real names in commit messages, screenshots in PRs, or analytics event labels.
- A "demo build for friends/family" goes out with real names.

**Phase to address:**
**Phase 1 (Foundations) — non-negotiable.** The content schema, the ID-only convention, the dual-name-set build flag, and the CI sweep must exist *before any content is authored*. Retrofitting this in Phase 4 is a near-rewrite.

---

### Pitfall 2: Spectator-only matches are boring text walls

**What goes wrong:**
The player has no in-match input. The match resolves as text: "Minute 23 — chance for [your player] — saved." After three matches it feels like a stats readout. Drama collapses, players skip past matches, and the core fantasy ("being a footballer in a big moment") evaporates exactly when it matters most (Champions League knockout). New Star Soccer's 2003/2004 text-commentary format only worked because *intervention prompts* punctuated it — the project explicitly forbids that.

**Why it happens:**
- Devs treat the match like a stats calculator and render the result as a paragraph. There's no narrative arc within the match (no rising tension, no swings of momentum).
- All match minutes are weighted equally. A boring midfield 0-0 stretch gets the same screen time as a counter-attack.
- "Your player" is described in third person and the camera (text focus) is on the team, not on him. The player feels like an observer of someone else's game.
- No visceral feedback at goal/red-card/winning-tackle moments — no haptics, no big-typography moment, no crowd-noise SFX (text+icons doesn't ban audio).

**How to avoid:**
1. **Cinematic minute compression.** Out of 90 minutes, dramatize only 6–12 "beats" (chances, goals, fouls, tactical shifts, the winning play). The rest is a one-line "uneventful" filler with a tick-up clock. Players don't want a play-by-play; they want a highlight reel.
2. **First-person camera on the player.** Every beat is framed around what *your player* does, feels, sees ("You take the ball at the edge of the box. The crowd inhales."). Even when he's not involved, frame it as his perspective ("From the bench, you see Hernández miss the chance.").
3. **Pre-match and post-match agency** — the player can pick a mentality, give a press-conference quote, choose a celebration if they score, react to the result. These give the *feel* of agency without in-match controls.
4. **Stakes lifting** — make late knockouts feel different. Different background colour scheme, slower beat pacing, longer text on each beat, named camera-cuts to crowd/family/manager.
5. **Variable beat templates** — at least 30–50 distinct beat templates per match outcome class (you scored / you missed / you assisted / you got booked / nothing happened to you). Random selection from too few = repetition burnout in match #5.
6. **Haptic and SFX on key beats** — a goal pulse, a tackle thud, a final-whistle long buzz. Mobile haptics + audio do enormous work where graphics aren't allowed.
7. **Skip-to-result option always present.** Players who don't want to read have an opt-out. Forcing the read drives uninstalls.

**Warning signs:**
- Playtesters skip-tap through the entire match.
- Match readouts feel "samey" after 3 matches.
- The same template lines appear twice in one match.
- Playtesters can't recall a specific match moment 10 minutes after playing.

**Phase to address:**
**Phase 3 (Match simulation prototype) — must be playtested.** Don't ship the season-summary loop without a working knockout-match dramatization that at least 3 outside testers say is "exciting." If it isn't exciting in v1, players will simply skip every late knockout — defeating the entire match-by-match feature.

---

### Pitfall 3: Shipping with too few life events → repetition burnout in week one

**What goes wrong:**
v1 ships with, say, 200 life events. A career is 20 in-game years × ~20 events/year = ~400 event slots. Players see every event by their second career. Reddit/TikTok screenshots show duplicate event chains. Day-30 retention collapses. The fact that BitLife "gets a bit repetitive after a while" is the existential threat — and BitLife has 7 years of accumulated content. A v1 with thin content will hit the wall in a week.

**Why it happens:**
- Authoring events is slow, undervalued work. Devs prioritize engine features ("attribute system v2!") over content because engineers feel productive writing code, not copy.
- No content authoring pipeline. Events are hand-coded in TS/Dart files, making each new event cost engineering time, not designer/writer time.
- No taxonomy of event categories. Devs author what's easy ("buy a car") and skip what's hard ("father has a stroke during your debut season"). Content ends up emotionally narrow.
- No measurement of repeat-rate. There's no metric for "how many duplicates per session."
- Localization isn't planned, so events get re-authored later from scratch.

**How to avoid:**
1. **Event authoring pipeline before any events.** Events are data (YAML/JSON or a simple custom DSL), not code. A non-engineer can write and test an event end-to-end without touching engine code. This is the highest-leverage architectural decision in the project after the rename layer.
2. **Target content density.** Plan for **≥ 800 unique life events** at v1 launch, split across the four life systems. Anecdotal benchmark — BitLife's per-system event count is in the hundreds, after years. v1 needs enough density that a 15-year career sees < 15% duplicate event surfacing.
3. **Event categorization with quotas.** Every life system (relationships, money, image, health) gets a quota across emotional registers: comedy, tragedy, mundane, dramatic, life-changing. Track and enforce — don't let "buy a luxury watch" outweigh "your child gets sick."
4. **Event chains, not isolated atoms.** A single event ("you meet a partner") should branch into a 3–8 event chain over multiple seasons. This is what BitLife players love — long arcs feel "alive." 200 atomic events feel like 200 dice rolls. 100 chains feel like 100 stories.
5. **Context-gated events** — an event for "your son turns 18" is unique to one career year. Context gating turns the same author-hours into more *felt* variety because players see different events based on their state.
6. **Repeat-rate telemetry from beta.** Log event-ID occurrences per playtest career. Any event firing > 2x per career is a tuning target.
7. **Localization-ready strings from event #1.** Even with English-only v1, route every event string through the i18n layer.

**Warning signs:**
- Engineering velocity is high but the event count after 3 weeks is < 100.
- Events are written by engineers, not designers/writers.
- An event file references engine internals (e.g., directly imports a class) → authoring is gated on engineering.
- Playtesters say "I've seen this before" within 30 minutes.

**Phase to address:**
**Phase 1 (Foundations)** — the authoring pipeline. **Phase 2 (Content scale-up)** — bulk authoring. The pipeline must precede content, or content rework is inevitable.

---

### Pitfall 4: World-model drift — by year 10 the simulated football world is nonsense

**What goes wrong:**
At career-year 10, the player notices: every striker in the top league is 28 years old (no one retires young), every transfer fee is €500M (NPC stat inflation), the same NPCs win the Ballon d'Or three years running, retired legends are still listed as active in the manager-database, club tiers haven't shifted (no relegations/promotions cascading right), and national teams call up players who haven't existed for 4 years. Immersion collapses. This is the exact bug class FM regen players surface to this day in long saves.

**Why it happens:**
- The world simulation is layered onto the player's career as an afterthought rather than treated as a first-class system.
- New NPC ("regen") generation samples from a fixed distribution that doesn't compensate for retired-player drain or league-tier shifts.
- NPC stat ceilings creep upward because there's no anti-inflation invariant (e.g., "league-average attribute must stay within ±5 of starting baseline").
- No periodic world-integrity test: "after 20 sim years with no player input, does the league still look plausible?"
- Retirements, transfers, manager turnover and national-team cycles are independent ticking systems that drift apart.

**How to avoid:**
1. **World simulation is a Phase-1 invariant, not a "nice to have."** Treat the football world as a system that must run plausibly for 30+ in-game years even with no player. That's the test bar.
2. **Headless world-sim test harness.** A CLI tool that fast-forwards the world 30 years with no player and dumps: average top-league striker age, top scorer per season, ballon d'or winners (uniqueness over 10 years), league table positions stdev, retirement age distribution. Run on every PR that touches sim logic.
3. **Hard invariants** — explicit asserts that fire in dev: top-league average age within [24, 30]; top-scorer age within [21, 33]; no player active beyond age 40 (with rare named exceptions); average transfer fee within ±20% of baseline + inflation curve; club tiers reshuffle at expected promotion/relegation rates.
4. **Cohort-based regen.** New NPCs are generated in birth cohorts that backfill the retirement drain — keep total active-player count and per-position counts stable.
5. **Explicit inflation model** — money grows on a curve, but player attributes do NOT. Decouple economic inflation from skill inflation.
6. **Bounded reputation** — Ballon d'Or, ranking lists, awards must rotate. Add an explicit recency penalty that prevents the same NPC winning year after year unless context demands.
7. **Don't simulate the entire world.** Anything outside the player's leagues of interest can be tiered down to summary stats. Full per-player simulation across 50+ leagues is where FM-class scope creep starts.

**Warning signs:**
- The headless harness shows top-league average age > 30 by sim-year 5.
- The same name keeps winning Ballon d'Or in beta saves.
- Transfer fees in year 8 are 10× year-1 fees.
- An NPC's birthdate puts them at age 47 and still active.

**Phase to address:**
**Phase 1 (Foundations)** — world simulation skeleton + headless harness. **Phase 5 (Long-game polish)** — tune invariants against real beta saves.

---

### Pitfall 5: Save schema is brittle — v1.1 breaks every v1 save

**What goes wrong:**
v1.0 saves are a single JSON blob serialized from the in-memory game state. v1.1 adds a new field to the player struct ("mentalHealthIndex"). v1.0 saves load with that field undefined → game crashes on first menu open, or silently sets index = 0 ("severely depressed") and breaks every career mid-run. Store reviews crater: "lost my whole career, 1 star." Steam/FM bug trackers are full of these reports — save corruption from version mismatch is a perennial top-3 bug class for save-heavy games.

**Why it happens:**
- Devs serialize live class instances or rely on field presence/absence rather than a versioned schema.
- No migration function per version bump.
- No save-load round-trip test in CI.
- Cloud-sync (iCloud / Google Play Games Services) creates additional conflict modes — two devices with mismatched schema versions overwrite each other.

**How to avoid:**
1. **Save format = versioned envelope.** Every save file has a top-level `{ schemaVersion: N, checksum: "...", payload: {...} }`. The loader inspects `schemaVersion` first and dispatches to a migration chain.
2. **Migration chain pattern.** Migrations are pure functions `vN → vN+1`. To load a v1 save in v5 of the app, run migrate_1_2 → migrate_2_3 → ... Each migration is unit-tested with fixture saves committed in the repo.
3. **Forward-incompatible flag.** If a save's `schemaVersion` is *higher* than the app supports (downgrade scenario), refuse cleanly with a friendly message — never auto-corrupt.
4. **Checksum on every save.** Detect partial-write corruption before attempting to load. If invalid → fall back to the previous save.
5. **Always keep N=2 backup saves rotated.** Sports Interactive's documented best-practice and Meta's save-best-practices both call this out.
6. **Cloud-sync conflict policy must be explicit.** When two devices' saves diverge (laptop vs phone), the user is asked which to keep — never silent-overwrite. Default heuristic: keep the most recent `lastPlayedAt`, but show a dialog.
7. **Save-load round-trip test in CI.** For every PR touching state shape: load a baseline v1 save, run for 5 sim-years, save, reload, assert state equivalence. Plus migration tests for each schema version.

**Warning signs:**
- The save format is "whatever `JSON.stringify(state)` produces."
- No `schemaVersion` field on day one.
- A code refactor renames a state field and no migration is added.
- Beta testers report "career disappeared after update."

**Phase to address:**
**Phase 1 (Foundations)** — schema envelope and migration framework. Every subsequent phase — adds a migration as needed.

---

### Pitfall 6: Monetization breaks career integrity → store flag, low retention, or both

**What goes wrong:**
The team adds rewarded ads that grant in-career advantages: "watch a video to heal an injury instantly," "watch a video to get a 5-attribute boost in this match," "watch a video to dodge a scandal." The career stops feeling like a life and starts feeling like a slot machine. Reviews call it "pay-to-win disguised as ads." Apple has flagged apps that use rewarded ads in ways that manipulate game outcomes (Apple guidelines explicitly prohibit rewarded ads tied to store rankings; broader F2P best-practice is to keep rewarded ads to *cosmetic or non-progression* rewards). Interstitial frequency exceeds 1 per 90s → uninstalls spike. Premium upgrade priced too high → 0% conversion. Priced too low → ad inventory undercuts itself.

**Why it happens:**
- "Just put a rewarded ad here" is the easiest pitch and devs say yes to all of them.
- No defined rule for what rewarded ads are allowed to do.
- No interstitial frequency cap, ads fire on every menu transition.
- Premium upgrade price is set by gut, not by benchmark.
- "Skip injury / undo decision" feels harmless individually but corrupts the simulation's premise.

**How to avoid:**
1. **Rewarded-ad charter, in writing.** Rewarded ads may grant: extra cosmetic title flair, an additional save slot, a single retry of a *non-pivotal* random event (not injury, not scandal, not red card). Rewarded ads may NEVER: heal an injury, change a match result, boost an attribute, undo a life decision, undo a relationship event. Document this and code-review against it.
2. **Interstitial frequency cap.** No more than 1 interstitial per 3 minutes of gameplay AND never between two halves of an active "decision moment." Insert at natural breaks (end of season, end of off-season, after retirement event). Industry benchmark for casual/life-sim: 6–10 rewarded views/session, hard cap on interstitials at ~1 per 2–3 min.
3. **Premium upgrade = ad removal only.** No "premium-only events," no "premium attribute boost." This is BitLife's pattern and the only one that doesn't break F2P fairness. Single one-time price.
4. **Price benchmark from comparables.** BitLife "Bitizenship" is ~$3.99 one-time. Price within $2.99–$5.99 USD globally; localize price tiers per Apple/Google country bands.
5. **No lootboxes, no gacha, no real-money risk.** Hard constraint already in PROJECT.md — keep it. Gambling content (even simulated) is a hard Google Play / Apple risk and a Family-Policy disqualifier in some markets.
6. **No "watch ad to revive your career" or "watch ad to come back from retirement."** These are the most tempting and most game-breaking. Hard no.

**Warning signs:**
- Any rewarded-ad placement that changes a sim outcome the player didn't earn.
- Designers proposing rewarded "skip the injury" features.
- Interstitials firing during a decision modal.
- Beta reviews say "feels pay-to-win."

**Phase to address:**
**Phase 4 (Monetization integration)** — but the charter must be written in **Phase 0/1** so it constrains design decisions throughout.

---

### Pitfall 7: Store submission rejection on content (drugs, infidelity, alcohol, gambling)

**What goes wrong:**
The team writes events involving drugs ("your teammate offers cocaine in the locker room"), infidelity ("amantes" system, explicitly in PROJECT.md), alcohol abuse ("you wake up still drunk before training"), and partying. Apple rejects under Guideline 1.1 (objectionable content) for "encouraging drug use" or for "lack of age gate" or for too-explicit sexual themes. Google rejects under Inappropriate Content policy or flags the listing as Mature, removing it from family-friendly recommendation surfaces. Worse — a single ambiguous event ("place a bet on your own match") can flag the entire app as gambling content, which is a near-instant block in many markets.

**Why it happens:**
- Devs assume BitLife's content profile is a green light — but BitLife has 7 years of incremental rating history; a new app submitting day-1 with the same content gets scrutinized harder.
- Apple's content policy explicitly bans apps that "encourage consumption of tobacco, vape, illegal drugs, or excessive alcohol." How an event *frames* the choice matters legally.
- "Simulated gambling" (betting on matches, casino mini-games) is treated as gambling content even with no real money.
- Age rating mismatch (declare 12+ but include drug content) is a top rejection cause on Google Play in 2025.

**How to avoid:**
1. **Self-rate honestly: 17+ on Apple, "Mature 17+" on Google.** BitLife's profile. Don't try to rate younger.
2. **Drug/alcohol events: framing matters.** Show consequences (suspension, scandal, career damage) — never neutrally rewarded outcomes. Apple's review reads tone, not just text. "You try cocaine and your attributes go up" → rejection. "You try cocaine, fail a drug test, get banned for 2 years" → acceptable mature content.
3. **No betting on matches, no in-app casino, no slot-style RNG visualizations.** Even framed as fiction, this triggers gambling-content review and excludes the app from Family channels in some markets.
4. **Affairs / "amantes" — keep textual.** No explicit imagery, no explicit text. "You spent the night with X. The story goes to the tabloids." This is the BitLife-acceptable register.
5. **Age gate at first launch** — "Are you 17+?" gate. Doesn't legally enforce but documents intent.
6. **Privacy policy + content disclosure forms filled honestly.** Google Play Data Safety form must declare ad SDK data collection. Apple App Privacy section likewise. Lying gets you removed; honest disclosure rarely does.
7. **Submission rehearsal — internal review build, screenshot every controversial event, draft the App Review answers in advance** ("This app depicts mature themes including drug use, alcohol abuse and infidelity. Themes are presented with consequences, not glorification. Rated 17+.").

**Warning signs:**
- Designer proposes a "Vegas night" event with a slot animation.
- Drug events grant attribute bonuses with no downside.
- The team rates the app 12+ to widen audience reach.
- Privacy form isn't filled until the day of submission.

**Phase to address:**
**Phase 4 (Pre-submission readiness)** — content audit + submission rehearsal. **Phase 0** — write the content rating decision and rewarded-ad charter so events stay within rails.

---

### Pitfall 8: React Native / Expo bundle bloat + jank on low-end Android

**What goes wrong:**
On a $80 Android device (the global mass-market reality), the JS bundle takes 8 seconds to parse on app launch, menu transitions stutter at 12 fps, list scrolling drops frames, and battery drains 20% per hour. The text-only premise gives no excuse for slowness. Users on Android One / Go devices uninstall in week 1. The baseline RN JS bundle is ~700 KB before any app code; add unoptimized state and dependencies and you can easily reach 5–10 MB JS, multi-second cold starts.

**Why it happens:**
- Devs target their own iPhone 15 / Pixel 8 in dev and never test on a real low-end device.
- Importing whole libraries (lodash, moment, date-fns root) instead of tree-shaking.
- Animations done in JS-thread instead of native driver / Reanimated.
- State updates that re-render the entire screen on every season-tick.
- Hermes is not enabled (or precompiled bytecode is skipped).

**How to avoid:**
1. **Pick the engine for the constraint.** Two viable picks: Flutter (smaller binary base ~5 MB, native compile via Dart AOT, Skia/Impeller renders consistently on low-end; tradeoff: less mature ad-SDK ecosystem) or React Native + Expo with Hermes enabled + RN 0.74+ New Architecture (mature ad SDKs, larger community; tradeoff: more discipline needed to stay performant). **Recommendation: choose by ad-SDK maturity** — that's the dimension where RN currently wins.
2. **Performance budget, enforced.** Cold start ≤ 3s on a baseline target device (e.g., Samsung Galaxy A14 / Moto G Play). Frame budget ≤ 16ms (60 fps). Bundle size ≤ 4 MB JS. Memory < 200 MB resident.
3. **Test on a low-end device weekly.** Buy two — one Android ~$100 device, one old iPhone (SE 2020). Run the build every Friday. Track FPS in a dev overlay.
4. **Hermes ON, Hermes bytecode precompiled** (if RN). Mandatory.
5. **Native-driver animations only.** No JS-thread animation. Reanimated 3 with `worklet` everywhere.
6. **State partitioned by screen.** Don't put the whole career into one global store that triggers re-renders on every change. Use selectors + memoization (Zustand/Jotai/Redux-Toolkit with structural selectors).
7. **List virtualization.** `FlashList` (RN) or `ListView.builder` (Flutter) for any event log, transfer history, season-by-season recap.
8. **Battery profile.** No polling loops. No `setInterval` for the game-clock — use event-driven progression.

**Warning signs:**
- Dev says "it's smooth on my phone" without specifying the device.
- Bundle analyzer hasn't been run in 4 weeks.
- Frame-rate overlay shows < 50 fps on a low-end device.
- Cold start > 5s anywhere.

**Phase to address:**
**Phase 1 (Foundations)** — engine + performance budget + test-device strategy. **Phase 3/4** — regular bundle-size and frame-rate gates per PR.

---

### Pitfall 9: Ads SDK integration is a swamp (ATT, GDPR, fill rates, mediation)

**What goes wrong:**
The team adds AdMob, ships, and discovers: ATT prompt order is wrong (rejection from Apple); GDPR consent isn't gathered before ads fire (legal exposure in EU + Google Play warning); the IDFA explainer message wording violates Apple policy (rejection); ad fill rates on emerging-market Android are < 30% so users see white boxes; no mediation = single-network revenue is 30–50% of mediated revenue; the iOS 17.4 ATT bug causes premature LAT mode without you noticing.

**Why it happens:**
- Ads SDKs treat consent and platform-permission orchestration as the app's responsibility, but the docs are scattered across AdMob, AppLovin MAX, IAB TCF, Apple's ATT, Google UMP, and Play Data Safety.
- Devs follow an outdated tutorial.
- No mediation layer = single-source ad demand = poor eCPM, especially outside US/EU.
- The consent flow is built once and never re-validated when SDK versions or OS versions update.

**How to avoid:**
1. **Pick a mediation SDK from day one.** AppLovin MAX or AdMob mediation. **AppLovin MAX is the safer pick** — it bundles UMP-based GDPR + ATT orchestration and automates the right prompt order. (HIGH confidence per AppLovin docs.)
2. **Consent flow is GDPR-first, ATT-second.** Show certified CMP / Google UMP banner (if user is in EEA) → if user consents to advertising → trigger ATT. Reverse order = legal issue + Apple rejection risk.
3. **No pre-prompt before ATT.** Apple has rejected apps for "explainer" UI shown immediately before ATT that promises rewards for opting in. Educational copy on the *previous* screen is fine; a modal-before-ATT is not.
4. **Use UMP SDK certified CMP** (Google or paid CMP like Didomi/OneTrust). Google requires a certified CMP for AdMob/AdSense traffic in EEA since 2024.
5. **Mediation with ≥ 4 ad networks** for fill in emerging markets (AppLovin, Meta Audience Network, Unity Ads, Mintegral are the usual mix outside Google).
6. **Test on a clean device per OS update** — iOS 17.4's ATT bug shipped silently; if you don't test, you don't know your LAT-mode users are being misclassified.
7. **Privacy policy hosted at a stable URL** linked in both store listings. Mention every SDK that collects data.

**Warning signs:**
- Ad fill rate < 50% globally.
- Apple rejection citing 5.1.1 or 5.1.2 (data collection / consent).
- ATT denial rate > 80% on iOS (suggests pre-prompt is hostile or ATT fires too early).
- No mediation, single network.

**Phase to address:**
**Phase 4 (Monetization integration)** — but pick the mediation SDK in **Phase 1** because it influences SDK setup.

---

### Pitfall 10: Hard-coded English strings — localization later is a rewrite

**What goes wrong:**
v1 ships English-only with strings embedded in event-branch code: `if (player.injured) return "You pulled your hamstring";`. Six months later, Spanish localization starts. Now every event file needs to be opened, every literal pulled into a key file, every conditional re-checked for interpolation, every gender/plural variant retroactively engineered. Spanish/French need gendered nouns; Arabic needs RTL; CJK needs different line-breaking. The English-first codebase has all these assumptions baked in. The "easy English-only v1" promise becomes a 3-month tax to ship language #2.

**Why it happens:**
- "We're English-only for v1" is read as "I don't need to think about strings."
- Strings get embedded in event YAML / TS files as plain literals.
- UI assumes Latin character widths.
- Date and number formatting uses `toString()` instead of `Intl`.

**How to avoid:**
1. **i18n layer from event #1.** Every player-visible string is a key (`event.injury.hamstring.intro`) routed through `i18next` (RN) or `intl` (Flutter). The English value lives in `en.json`. Adding Spanish later is one file, not a refactor.
2. **No string concatenation in code.** Use ICU MessageFormat for interpolation, plurals, gender. `"You earned {count, plural, one {# euro} other {# euros}}"`.
3. **No font-baked-in pixel widths.** Use flex layouts. Test once with a "double-length English" pseudo-locale (Lorem expansion).
4. **RTL planned** — wrap-axis layouts use `start`/`end`, not `left`/`right`. Even if Arabic ships later, the cost is one CSS sweep, not a redesign.
5. **CJK line-breaking** — never use word-based truncation logic.
6. **Number/date formatting via Intl** — `Intl.NumberFormat`, `Intl.DateTimeFormat`. Salary "€5,000,000/week" in one locale becomes "$5,000,000/sem" or "5 000 000 €/semaine" automatically.
7. **String extraction CI check** — a script that fails the build if any TSX/Dart file contains a raw user-facing string outside the i18n layer.

**Warning signs:**
- Grep for `"You "` or `"Your "` in event files returns hundreds of hits inside code.
- The team says "we'll extract strings later."
- A UI line is hardcoded to "Career" instead of `t('career.title')`.

**Phase to address:**
**Phase 1 (Foundations)** — i18n architecture decision and lint rule. **Phase 2+** — every event goes through the layer.

---

### Pitfall 11: BitLife-clone UX traps — decision fatigue, menu depth, no pacing controls

**What goes wrong:**
The UI buries actions 4 menus deep ("Life → Body → Health → Doctor → Appointment"). Every season presents 8 decisions in a row with no rhythm. There's no auto-skip across uneventful seasons in the middle of a career. No save slot lets the player try a risky decision and revert. After 20 minutes the user feels exhausted, not entertained.

**Why it happens:**
- Devs design the data model first and the UI maps directly to it. Schema-driven UI is deep and ugly.
- All decisions feel "equally important" because the engine treats them as such.
- No pacing system: no "boring years" that fast-forward, no "milestone years" that slow down with extra texture.
- One save slot = no experimentation; players who lose a key decision quit.

**How to avoid:**
1. **Max menu depth = 3.** Home → category → action. Anything deeper gets surfaced contextually as a "card" instead of a menu path.
2. **Decision pacing model.** Not all years are equal. Quiet years auto-advance with a single 1-screen summary. Big years (debut, transfer, big tournament, marriage, childbirth, retirement) get 5–10 decision cards. Tune the ratio: ~30% big years, 70% summary years.
3. **Multiple save slots** — at least 3, preferably 5. BitLife's lack of slots is its most criticized UX. Differentiate this.
4. **Auto-advance toggle** — let the player set "auto-advance unless something interesting happens." Casual session = 15 minutes; whole-career session = 30 minutes.
5. **Information density per screen** — show consequences inline. Don't make players tap into a sub-screen to see "what does this attribute mean."
6. **Icon-first, text-secondary.** BitLife-style relies on emoji-like icons doing the heavy lifting; text is supportive. This is also what makes localization cheaper.
7. **Undo affordance for trivial mistakes** — a single "undo last menu tap" within a 5-second window prevents misclick frustration. Not an undo for life decisions — just navigation.

**Warning signs:**
- Playtester says "I don't know what to do" on the home screen.
- Average session length < 5 minutes (people bouncing).
- Average career completion rate < 20% (people quitting mid-career).
- Time-per-season > 4 minutes for routine seasons.

**Phase to address:**
**Phase 2 (UI / pacing prototype)** — playtest the rhythm before content scale-up.

---

### Pitfall 12: Solo / small-team scope creep into Football-Manager depth

**What goes wrong:**
The team starts adding tactical mid-game decisions ("set formation before kickoff"), then per-player development plans, then a transfer-market UI with scouting reports, then youth-academy management, then a press-conference simulator. Six months pass. The "solid MVP" deadline slides 18 months. The thing they shipped is now a worse Football Manager, not a richer BitLife — diluting both pitches. PROJECT.md already forbids this; the discipline to *keep* forbidding it is the issue.

**Why it happens:**
- Engineering features are addictive to build. Content is grindy and undervalued.
- Every football fan in the team has "just one more idea." With no PM to gate, they all land.
- Comparable benchmarks (FM, FIFA Career) raise the implicit bar.
- "But it would be cool if…" wins all the design arguments.

**How to avoid:**
1. **Re-read PROJECT.md "Out of Scope" every sprint planning.** Specifically: in-match interactive decisions, manager mode, multiplayer, real licensed names, languages beyond English.
2. **One-page MVP scope frozen at Phase-0 end.** Any feature outside it requires a written tradeoff decision (cut something to add something).
3. **Content count beats feature count.** Velocity metric is "events shipped this week," not "systems built this week." A solo team's scarce resource is *content authoring*, not engineering.
4. **No premature analytics platform.** Don't build a custom analytics dashboard. Use Firebase + a 5-event taxonomy. Anything more is engineering hiding from content work.
5. **No premature optimization of un-launched systems.** Don't refactor the world simulator three times before you have a playable loop.
6. **Time-box engine work.** Engine systems get a fixed budget (e.g., 4 weeks each). Past budget = freeze and move to content.
7. **Visible "out of scope" list in the team channel/board.** New ideas go there, not into the sprint.

**Warning signs:**
- A team member is excited about a feature not in PROJECT.md.
- The roadmap grows phases instead of shrinking unknowns.
- Week-3 event count is < 30 but engine code is 5,000 lines.
- A "press conference simulator" gets a PR.

**Phase to address:**
**Phase 0 (scope freeze)** — the line is drawn. **Every phase transition** — re-affirm.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Real club/player names in dev code "for now" | Faster dev-time mental model | Costly rename-layer build, leak risk into release builds | **Never** — use IDs from day one |
| Events as code (TS/Dart files) instead of data | "I'll just hardcode this one" | Authoring blocked on engineering for every new event; localization rewrite | Never past Phase 1 |
| Hard-coded English strings | Skip i18n boilerplate | 100% of strings rewritten for language #2 | Never |
| Single save slot | UI simplicity | Top-3 user complaint, no experimentation | Never — ship ≥3 slots |
| Save = `JSON.stringify(state)` no version | Quick to ship v1 | v1.1 update destroys every player's career | Never |
| No mediation, AdMob only | One SDK to integrate | 30–50% revenue left on the table in emerging markets | Acceptable only for soft launch in one market |
| Rewarded ad to "heal injury" or "undo scandal" | Easy revenue lever | Pay-to-win reviews, store flag risk, career-integrity collapse | Never |
| Skip headless world-sim test harness | Save 1 week of build | Year-10 saves are nonsense, late-game retention collapses | Never |
| Test only on dev's iPhone | Faster iteration | Low-end Android = uninstall in week 1 | Never — buy the test device |
| Real fixture data / real player birthdates baked in | Lazy realism | Trademark + likeness exposure, world drift over years | Never |
| Premium IAP includes gameplay advantages | Higher conversion | "Pay-to-win" reviews, store-policy review risk | Never — premium = ad removal only |
| Polling-based game-clock | Easy to write | Battery drain, jank on low-end | Never — use event-driven progression |
| Skip CI build sweep for real-name strings | Faster releases | One missed string = takedown notice | Never past Phase 2 |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| AdMob / AppLovin MAX | Init SDK before consent gathered | UMP/CMP first → consent → ATT (iOS) → init ad SDK |
| Apple ATT prompt | Showing a custom "please opt in for rewards" modal immediately before ATT | Educational copy on prior screen, not adjacent modal; never offer rewards for ATT opt-in |
| Google Play Data Safety form | Fill it on submission day, guess at SDK behavior | Maintain a live SDK→data-collection mapping doc and copy it at submission |
| Privacy policy | Boilerplate template, no SDK names | List every SDK by name, link to its data practices, hosted at stable URL referenced in both stores |
| Cloud save (iCloud / Google Play Games Services) | Silent last-write-wins on conflict | Detect conflict, prompt user, default to most-recent `lastPlayedAt` with explicit dialog |
| iOS in-app purchase (premium upgrade) | Test only with sandbox account, miss receipt validation | Validate receipts server-side OR via StoreKit 2 transaction APIs; handle restore-purchases |
| Google Play Billing | No restore-purchases button | Mandatory per Google Play policy; one tap from settings |
| Firebase Analytics + Crashlytics | Free-form event names, no taxonomy | Lock a < 20-event taxonomy at Phase 1; don't add events ad-hoc |
| Push notifications (FCM/APNs) | Default-on, spammy | Opt-in only, respect quiet hours, one notification per meaningful career milestone, never marketing pings |
| Deep links / universal links | Only configured pre-launch | Configure at Phase 1 so dev/QA can link straight into a state |
| OS update (iOS / Android major) | Test only on day-of-update for the user | Run on iOS/Android betas in CI to catch ATT/SDK regressions early (the iOS 17.4 ATT bug pattern) |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Whole-state re-render on each event tick | Menu transitions stutter, FPS drops mid-season | State partitioning + selector memoization | At ~500 events in a save (year ~5) |
| JS-thread animations | Stutter on screen transitions on cheap Android | Native driver / Reanimated worklets only | Immediate on baseline low-end device |
| Save file grows unboundedly with event history | Save/load > 2s by year 10, file > 5 MB | Cap event-log to last N seasons; archive older to summary stats | Year 8–10 |
| Polling game clock | Battery 20%/hr, hot device | Event-driven progression, no `setInterval` for game time | Immediate |
| Synchronous world simulation on UI thread | Multi-second freezes at season-end | Off-main-thread simulation (Web Worker / Isolate); show progress UI for ≥ 1s ops | At a fully-featured world sim (year 1) |
| Untreeshaken lodash / moment / date-fns root imports | Bundle > 5 MB | `date-fns` modular imports, drop lodash entirely, use native Intl | Immediate |
| Loading all events into memory at boot | Cold start > 5s, OOM on low-end | Lazy-load event packs by life-stage / system | At ~500 events |
| Image / icon spritesheet bloat | Bundle bloat, slow first paint | Vector icons (react-native-svg / Flutter SVG) over PNG sprites | Immediate |
| List of seasons / events rendered all at once | Scroll jank on history screens | `FlashList` / `ListView.builder` virtualization | Year 5+ |
| Cloud save uploads on every state change | Network burn, battery drain, store rate-limit | Debounced cloud save, only on significant milestones | Immediate on cloud-save day 1 |

## Security & Privacy Mistakes

Domain-specific issues beyond OWASP basics.

| Mistake | Risk | Prevention |
|---------|------|------------|
| Storing IDFA / GAID without consent | GDPR fine, Apple rejection, Google Play warning | Gate all advertising-ID access behind consent state; never read pre-consent |
| Logging real player names from dev builds to analytics | Trademark exposure even from dev usage | Strip / hash all entity names in analytics events; never log raw player/club strings |
| Server-side leaderboards / "best careers" feature | Becomes a community attack surface, off-spec for v1 | Don't ship — single-player only per PROJECT.md |
| Save file tampering for IAP unlock | Free "premium" via hex-edited save | Validate IAP via platform receipt, not via save flag; or accept that local-only IAP is OK for a single-purchase ad-remove with low piracy stakes |
| Crashlytics captures PII in event-string interpolation | Privacy report violation | Don't interpolate user-given text (e.g., custom player name) into log statements |
| Privacy policy doesn't mention every SDK | Google Play Data Safety mismatch → warning/removal | Auto-generate the SDK list from `package.json` + manual review |
| User input (custom player name) rendered as raw text in events | XSS-style injection if events ever go web/HTML | Escape user input even in native text rendering; reject control chars |
| Push notification deep link without authentication | Notification spoofing edge case | Sign push payloads or verify origin at handler |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Decision modal with no consequence preview | "I clicked yes, what happened?" | Show "X will improve, Y might suffer" hint before commit |
| Same event copy on repeat | Immersion break — "I've read this before" | Variant copy per event (3–5 phrasings) + context substitution |
| No way to skip to the next interesting season | Boring middle-career, players quit | Auto-advance toggle + smart "fast-forward to next big event" |
| Match results dumped as a stat line | No drama, players skip matches | Per-beat dramatization (see Pitfall 2) |
| One save slot | Can't experiment, sunk-cost quitting | ≥ 3 save slots + new-career-from-here option |
| Attribute bars without meaning | "What does 73 Finishing mean?" | Tier labels (Average / Good / World-class), in-context examples |
| Money displayed without scale comparison | "Is €5M/year good?" | League/age comparative context line ("Above median for your tier") |
| Achievement notifications during a tense decision | Breaks focus, feels gamified | Queue achievements for post-decision moments |
| Permadeath / "career ends" surprise | Rage quit | Telegraph risks (low fitness, bad reputation) before the irreversible event |
| Tutorial wall of text on first launch | Bounce on first session | Inline contextual hints; let the first season be the tutorial |
| Ads at the worst moment (mid-decision) | Uninstalls | Ads only at season-end / off-season / retirement breaks |
| No undo for misclicks in nav | Frustration | 5-second nav undo, NOT decision undo |
| Tiny tap targets on low-end Android | Misclicks, frustration | ≥ 44pt targets, generous spacing |
| No haptic / sound feedback on big moments | Goals feel flat | Haptics + SFX on goals, red cards, retirement, deaths |

## "Looks Done But Isn't" Checklist

- [ ] **Rename layer:** Often missing edge cases (achievement copy, push notifications, analytics labels, App Store screenshots). Verify CI sweep covers every output artifact, not just runtime UI.
- [ ] **Match simulation:** Often missing emotional pacing. Verify a playtester rates ≥ 3 of 5 late-knockout matches as "exciting."
- [ ] **Event content:** Often missing variant copy. Verify no event ID fires twice in a 15-year career without a different phrasing.
- [ ] **Save migration:** Often missing forward-compatibility tests. Verify fixture save from v1.0 loads cleanly in current build, every PR.
- [ ] **Localization layer:** Often missing one or two screens. Verify every TSX/Dart file passes the no-raw-strings lint.
- [ ] **Consent flow:** Often missing the EEA-only conditional. Verify a French/German IP triggers UMP banner; a US IP doesn't.
- [ ] **ATT prompt:** Often missing correct order. Verify ATT fires only after GDPR consent step, never before.
- [ ] **Ads:** Often missing frequency cap. Verify interstitial doesn't fire within 3 minutes of the previous one.
- [ ] **Rewarded ads:** Often missing the "no career-impact" rule. Verify no rewarded ad changes attributes, injuries, scandals, results, or relationships.
- [ ] **Premium upgrade:** Often missing restore-purchases. Verify restore works on a fresh install with the same Apple ID / Google account.
- [ ] **World simulation:** Often missing headless sanity. Verify 30-year no-player sim produces a plausible league snapshot.
- [ ] **Performance on low-end:** Often missing a real test device. Verify weekly run on a baseline Android (Galaxy A14 / Moto G Play tier).
- [ ] **Privacy policy:** Often missing newest SDK. Verify every SDK in `package.json` / `pubspec.yaml` is named in the policy.
- [ ] **Age gate / content rating:** Often missing the gate on first launch. Verify it fires once per device, and the rating in store metadata matches the content audit.
- [ ] **Cloud save conflict handling:** Often missing the dialog. Verify two-device divergence triggers a user-facing choice, not a silent overwrite.
- [ ] **Crashlytics + analytics:** Often missing PII strip. Verify no real player name, no custom player-name input, no email appears in event payloads.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Real name shipped to store | HIGH | Pull build, file emergency hotfix, rename + screenshot resubmit, draft a public statement, expect 24–72h listing freeze. Audit how it leaked, add CI rule. |
| Save schema breaks on update | HIGH | Push hotfix that migrates / fails-soft, restore from backup save slot, public communication, offer a "career replay" event to soften the loss |
| App Store rejection on content | MEDIUM | Reframe flagged event (consequences, not encouragement), age-gate, resubmit; engage App Review via reply |
| Spectator matches boring (post-launch reviews) | MEDIUM | Patch beat templates, add haptics, tune match-skip default; data-driven so no engine work |
| Content burnout reviews (Day-30 retention crash) | MEDIUM-HIGH | Author 200+ event sprint via established pipeline; if pipeline is good this is cheap, if not this is months |
| Ads fill < 50% | MEDIUM | Add 2 mediation networks (Meta Audience, Unity, Mintegral) |
| ATT denial > 90% | LOW-MEDIUM | Move educational copy earlier, never offer reward-for-opt-in, accept high denial as norm post-iOS-14.5 |
| Performance regression on low-end | MEDIUM | Bundle-size audit, profile renders, switch to FlashList, enable Hermes if not |
| Cloud save conflict data loss | HIGH | Restore from backup save, public apology, add explicit conflict dialog in next patch |
| World drift in long careers | MEDIUM | Patch invariants, ship balance update; existing saves benefit immediately if sim is deterministic from state |
| Hard-coded strings discovered at localization start | HIGH | 2–3 month string-extraction sprint; mitigate by doing this from day 1 (see Pitfall 10) |

## Pitfall-to-Phase Mapping

This is the most actionable section for roadmap creation. Each pitfall has a phase where it must be designed-in, and a phase where the prevention is verified.

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Real names leak to store | Phase 1 (Foundations) — ID-only schema + dual-name-set build flag + CI sweep | Phase 4 (Pre-submission) — full bundle grep + screenshot audit |
| Spectator matches boring | Phase 3 (Match dramatization prototype) — beat-template system | Phase 3 — 3 outside playtesters rate "exciting" |
| Too few events / repetition burnout | Phase 1 (Authoring pipeline) → Phase 2 (Bulk content sprint) | Phase 4 (Beta) — repeat-rate telemetry < 15% over 15-year careers |
| World-model drift by year 10 | Phase 1 (World sim skeleton + headless harness) | Phase 5 (Long-game polish) — 30-year sim plausibility check |
| Save schema brittleness | Phase 1 (Versioned envelope + migration chain) | Every PR — round-trip test in CI |
| Monetization breaks integrity | Phase 0 (Charter) → Phase 4 (Ad integration) | Phase 4 — design review against charter, no career-changing rewarded ads |
| Store content rejection | Phase 0 (Content rating decision + rewarded-ad charter) → Phase 4 (Submission rehearsal) | Phase 4 — internal review with draft App Review answers |
| Performance on low-end Android | Phase 1 (Engine choice + perf budget + test device) | Phase 3+ — weekly low-end device run, CI bundle-size gate |
| Ads SDK / consent integration | Phase 1 (Mediation SDK choice) → Phase 4 (Implementation) | Phase 4 — test ATT order, EEA conditional, fill rates in QA |
| Hard-coded strings | Phase 1 (i18n layer + lint rule) | Every PR — no-raw-strings lint |
| BitLife-clone UX traps | Phase 2 (UI / pacing prototype) | Phase 2 — playtesters complete a 15-year career, time-per-season measured |
| Scope creep into FM depth | Phase 0 (Scope freeze + out-of-scope list) | Every phase transition — re-affirm PROJECT.md Out of Scope |

## Sources

**Legal / IP (HIGH confidence — public lawsuits and policy documents):**
- [Manchester United sues Football Manager (Sky Sports)](https://www.skysports.com/football/news/11667/11992938/manchester-united-sue-football-manager-makers-over-use-of-clubs-name-in-game)
- [Manchester United v. SI / Sega (PC Gamer)](https://www.pcgamer.com/manchester-united-sues-football-manager-over-trademark-infringement-and-mod-support/)
- [EA Sports class action — image rights (Fordham IPLJ)](http://www.fordhamiplj.org/2021/11/11/fifa-how-does-the-most-successful-sports-video-game-obtain-player-i-rights/)
- [Image rights in video games — Fox Williams](https://www.foxwilliams.com/2021/03/09/its-in-the-game-unauthorised-use-of-image-rights-in-video-games/)
- [Brands in Sports Video Games — Mishcon](https://www.mishcon.com/news/brands-in-sports-video-games-whyfootball-managermight-be-the-exception)
- [PES generic team names (Goal.com)](https://www.goal.com/en/lists/the-best--worst-fake-team-names-on-pes--pro-evo/anccdjz4ch841hslr7suaqk9j)
- [Football game banned over player's image rights — Pinsent Masons](https://www.pinsentmasons.com/out-law/news/football-game-banned-over-players-image-rights)

**Store policy (HIGH confidence — Apple and Google official docs):**
- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Apple App Store rejection reasons (2025) — Twinr](https://twinr.dev/blogs/apple-app-store-rejection-reasons-2025/)
- [Google Play Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/16933379?hl=en)
- [Google Play Inappropriate Content](https://support.google.com/googleplay/android-developer/answer/9878810?hl=en)
- [Common Apple App Store Rejections — OneMobile](https://onemobile.ai/common-app-store-rejections-and-how-to-avoid-them/)

**Ads / consent (HIGH confidence — official AdMob/AppLovin docs + Apple developer):**
- [AdMob — Present IDFA message (iOS)](https://developers.google.com/admob/ios/privacy/idfa)
- [AdMob — Update your app for iOS 14+](https://support.google.com/admob/answer/9997589?hl=en&ref_topic=7384409)
- [AppLovin MAX — Terms and privacy policy flow (iOS)](https://support.axon.ai/en/max/ios/overview/terms-and-privacy-policy-flow)
- [GDPR + ATT compliance — SecurePrivacy](https://secureprivacy.ai/blog/gdpr-compliance-mobile-apps)
- [AdMob UMP SDK setup (Android)](https://developers.google.com/admob/android/privacy)
- [App rejection — UMP SDK GDPR + ATT issue (Google groups)](https://groups.google.com/g/google-admob-ads-sdk/c/huUa7eyMTEE)

**Monetization (HIGH confidence — industry benchmarks):**
- [Rewarded Ads 101 — Tenjin](https://tenjin.com/blog/rewarded-ads-101-launch-and-scale-with-proven-best-practices/)
- [Mobile Game Monetization Strategies — Adapty](https://adapty.io/blog/mobile-game-monetization/)
- [Rewarded video ROI — Yango Ads](https://yango-ads.com/blog/rewarded-video-ads-for-mobile-apps)

**Performance (HIGH confidence — official RN/Flutter docs):**
- [React Native — Performance Overview](https://reactnative.dev/docs/performance)
- [Expo — JavaScript bundle sizes](https://github.com/expo/fyi/blob/main/javascript-bundle-sizes.md)
- [React Native bundle size — Callstack](https://www.callstack.com/blog/knowing-your-apps-bundle-contents-native-performance)
- [Flutter vs React Native (BrowserStack)](https://www.browserstack.com/guide/flutter-vs-react-native)

**Save / migration (HIGH confidence — Meta + SI community):**
- [Save Game Best Practices — Meta](https://developers.meta.com/horizon/documentation/unity/ps-save-game-best-practices/)
- [Football Manager cloud sync / save corruption — community threads](https://community.sports-interactive.com/forums/topic/588146-corrupted-save-please-help/)

**Localization (HIGH confidence — official i18next + RN guides):**
- [react-i18next documentation](https://react.i18next.com/)
- [React Native i18n complete guide — IntlPull](https://intlpull.com/blog/react-native-i18n-localization-guide-2026)

**Domain reference / BitLife (MEDIUM confidence — review/community sources):**
- [BitLife review — Common Sense Media](https://www.commonsensemedia.org/app-reviews/bitlife-life-simulator)
- [BitLife — Bark App Review](https://www.bark.us/app-reviews/apps/bitlife-app-review/)
- [Football Manager regen drift (community)](https://community.sports-interactive.com/forums/topic/589976-unbalancedunrealistic-regen-player-attributes-and-positions/)
- [FC 26 career mode complaints (EA Forums)](https://forums.ea.com/discussions/fc-26-feedback-en/career-mode-overhaul-realism-immersion-ai-and-gameplay-improvements/13292948)
- [New Star Soccer (Wikipedia)](https://en.wikipedia.org/wiki/New_Star_Soccer)

**Solo dev / scope (MEDIUM confidence — practitioner blogs):**
- [Scope Creep: Silent Killer of Solo Indie Dev — Wayline](https://www.wayline.io/blog/scope-creep-solo-indie-game-development)
- [5 ways I beat scope creep — Rim Nassih](https://medium.com/@rimnassih/5-ways-i-beat-scope-creep-with-real-examples-as-a-solo-dev-c5f9bf7331a4)

---
*Pitfalls research for: mobile F2P text-based football life-simulator (BitLife × deep football world)*
*Researched: 2026-05-19*
