# Feature Research

**Domain:** Mobile life simulation game (footballer career), BitLife-style text+icons UI
**Researched:** 2026-05-19
**Confidence:** MEDIUM-HIGH (synthesized across BitLife, New Star Soccer, Hattrick, Soccer Life Simulator, Football Life Simulator, EA FC Player Career, Retro Bowl, and football-domain sources; some specific BitLife mechanics are MEDIUM confidence — verified across multiple guides but not from primary code)

---

## Executive Summary

The footballer-career-as-life-sim genre has three established lineages:

1. **Life-sim parent (BitLife)** — pure text+icon, year-per-tap pacing, breadth of jobs/events, no domain depth in any single career.
2. **Sports-life hybrid (New Star Soccer, Soccer Life Simulator, Football Life Simulator)** — focused on football, mixes match minigames with off-pitch lifestyle (girlfriends, cars, casinos, sponsors).
3. **Sports-sim narrative (Hattrick text reports, Retro Bowl career, EA FC Be A Pro)** — football-first with rich match presentation, light life layer.

**FootballLegend's unoccupied lane:** the *depth* of category 2 with the *pure text UX* of category 1 and the *real-world football structure* of category 3 — and crucially **spectator-only matches**, which means category 3's match-engine cost is removed but category 3's drama (Champions League final feel) must be preserved through writing, not gameplay.

The single highest-leverage design question is **Area 3 (match presentation)**. Every reference game except BitLife has *some* interactive match element. Pure spectator drama in text form is the genre risk and the genre opportunity. It gets the deepest treatment below.

---

## 1. Career Creation & Onboarding (Origin, Position, Attributes, Starting Club)

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Choose birth country / nationality | Sets eligible national team, league tier likelihood, cultural events | LOW | Drives early narrative ("son of a steelworker in Liverpool" vs "favela kid in São Paulo") |
| Choose position (GK / DEF / MID / FWD at minimum, ideally sub-roles like CB/CDM/CAM/ST/W) | Match outcomes and rating systems make no sense otherwise | MEDIUM | Position-specific stat layout is mandatory; GK is a special case with its own stat set |
| Starting attribute distribution (Pace, Shooting, Passing, Dribbling, Defending, Physical — the FIFA 6) | Players intuit this model from FIFA/EA FC | LOW | Use the established 6-stat model or a close variant; do not invent a novel system |
| Random/rolled origin story (background — family wealth, location, school) | BitLife's defining onboarding moment is "who did I roll" | LOW | Single biggest replayability hook of the genre |
| Reroll button before naming | BitLife users reroll 10+ times to get a desired starting context | LOW | Critical — never lock a roll |
| Starting club assigned via youth scouting outcome | Players need a plausible "where am I starting" anchor | MEDIUM | Should correlate with starting attributes + country (Brazilian wonderkid → Brazilian top-flight youth setup; English mid-tier → Championship youth) |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Origin archetypes with mechanical effects (e.g. "Academy Product" starts with higher technique but lower physicality; "Late Bloomer" starts weak but has a hidden growth curve) | Makes rolls feel meaningful, not cosmetic | MEDIUM | EA FC's archetype system shows the appetite; BitLife's traits show the format |
| "Footballing family" trait (father was a player, opens nepotism + pressure narrative) | Strong narrative hook unique to football | LOW | Cheap content win |
| Foot preference (L/R/both) with gameplay effect on position fit | Football fans expect this | LOW | Trivial to model, satisfies authenticity |
| Childhood club loyalty (fan of Club X) — creates emotional contract dynamics later | Powerful narrative payoff when you do or don't sign for your boyhood club | LOW | Just a flag at creation; massive narrative ROI |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Full character customization (face/hair/skin/clothes) | Players ask for it in every life sim | Conflicts with BitLife-style text-only constraint; doubles asset cost; doesn't actually drive retention in BitLife | Name + nationality + position is enough; identity is in stats + story |
| Manual stat point allocation at creation | Feels empowering | Players min-max into a single optimal build, kills replayability and balance | Roll-and-reroll model (BitLife); attributes earned through training, not allocated |
| Choose your starting club from a list | Sounds friendly | Removes the "I have to earn my way up" core fantasy; trivializes the journey | Scouting outcome determines starting tier; you can influence likelihood but not pick |

---

## 2. Season Loop & Calendar (Training, Matches, Transfers, Awards, Off-Season)

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Season-by-season default time progression with seasonal summary | This is the core pacing of the game | MEDIUM | End-of-season recap card is a key UI moment — appearances, goals, assists, trophies, rating |
| Pre-season → league season → cup → European competition → international windows → off-season → transfer window | The football year is well-defined; deviating from it breaks immersion | MEDIUM | Real-world calendar shape: Aug–May league, Jan + Jun/Jul windows, Mar/Sep/Oct/Nov international breaks, summer tournaments biennially |
| Training choices per season (focus area, intensity) | Every football career game has this; users expect attribute growth to be partially controllable | MEDIUM | Don't overdesign — 3–5 focus options is sufficient |
| End-of-season awards (Top Scorer, Team of the Season, Young Player, Ballon d'Or in elite years) | BitLife explicitly has Ballon d'Or; without it the career feels unrewarded | LOW-MEDIUM | Award qualification thresholds are the hidden complexity |
| Transfer windows (summer + winter) | Football fans will reject the game if signings happen randomly mid-season | LOW | Two discrete windows per season; off-window offers should be rare/special |
| National team call-ups, tournaments every 2 years (Euros/Copa/AFCON/Asian Cup), World Cup every 4 | Without these the career feels half-built | MEDIUM | Cycle calendar matters: WC 2030, Euros 2032 pattern |
| Off-season events (preseason tour, vacation, surgery window, contract renewals) | Every football game models the off-season as a beat | LOW | Good place to drop life events that don't fit during the season |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Seasonal narrative arc (mid-season crisis card, end-of-season redemption card) | Borrows from Football Drama / EA FC's storylines | MEDIUM | Authored beats > fully procedural events for emotional payoff |
| Form streaks visible season-long (cold/hot streak modifiers) | Makes seasons feel non-uniform | LOW | Just a multiplier with narrative skin |
| Manager change events that affect your role (new manager doesn't rate you / new manager builds team around you) | Drives transfer drama, mirrors real careers | MEDIUM | Strong emergent storytelling source |
| Adaptable role per season (you started as a winger, manager wants to convert you to a CAM at 28) | Real careers do this (Bale, Messi); few games model it | MEDIUM | Position migration as a deliberate mechanic |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Daily / weekly time granularity ("play through every week of the season") | More content feels valuable | Destroys pacing; BitLife's "tap a year" is its identity; players will not tap 52 times per season | Season-summary default with match-by-match only for designated key matches |
| Manual training drills (skill-by-skill, day-by-day) | Football Manager has it, sounds deep | Massive UX cost in text-only, very low marginal value over a high-level focus choice | Single seasonal training focus + intensity slider |
| Pre-season friendlies as playable beats | Realistic | Tedious; players don't care about preseason results | Mention them in a recap line; never make them a tap-through |

---

## 3. Match Presentation — Spectator-Only Design (CRITICAL DESIGN DECISION)

**This is the project's defining UX risk.** All major references either let the player play the match (FIFA, New Star, Retro Bowl), make tactical calls (Football Manager, Hattrick), or skip matches entirely (BitLife). FootballLegend wants late-tournament knockouts to feel *dramatic* while being purely passive. Below are the candidate presentations evaluated against that goal.

### Candidate Format A — Job-Event Format (BitLife style)

Single card: "You played in the Champions League Final. You scored. Your team won 2–1." → Tap to continue.

| Pros | Cons |
|---|---|
| Cheapest to ship | Zero drama for a "key" match — defeats the purpose of match-by-match mode |
| Familiar to BitLife users | Reduces the marquee moment to one tap |

**Verdict:** Acceptable for routine league matches. **Unacceptable for tournament knockouts.**

### Candidate Format B — Commentary Feed (Hattrick / Football Adventure style)

Scrolling text feed: minute-by-minute events ("12' — Chance for the home side, header saved!", "34' — GOAL! You finish from the edge of the box!"). Optionally with a small clock and live score header that updates in real time.

| Pros | Cons |
|---|---|
| Hattrick's 20-year-old text engine still retains users on this format alone — proven model | Pacing required: too fast = nothing lands; too slow = users bounce |
| Maximizes drama: live score swings feel real | Writing volume is enormous (event variety is the differentiator) |
| Works well in BitLife-style UI (all text) | Skip / fast-forward button is mandatory or users will rage |

**Verdict:** Strong fit for tournament knockouts. The format the project should anchor on.

### Candidate Format C — Scoreline with Stat Ticks

Static scoreboard at top. Below: a running ticker of stats updating (your touches, shots, key passes, rating from 6.0 climbing/dropping). Maybe periodic key-moment cards inserted between long quiet stretches.

| Pros | Cons |
|---|---|
| Information-dense, satisfies the "data" personality | Less narratively rich; feels like watching a stat page, not a match |
| Easier to implement than full commentary | Lower emotional engagement |

**Verdict:** Good as a *complement* (collapsible stat panel) but weak as the primary surface.

### Candidate Format D — Key-Moment Cards

Match is summarized as 4–8 discrete cards: "Kick-off", "First chance — your header saved", "GOAL — you assist from a corner", "Yellow card — late tackle", "Final whistle — 2-1 win, your rating 8.4". Tap through.

| Pros | Cons |
|---|---|
| Strong emotional pacing — each tap is a beat | Lower information density |
| Easy to skip/fast-forward (tap faster) | Risk of feeling like a slideshow, not a match |
| Easier to write well than minute-by-minute | Doesn't naturally support "live scoreline tension" |

**Verdict:** Strong fit. Especially if combined with live scoreline at top of screen so each card feels like it's contributing to a real game state.

### Recommended Hybrid (Table Stakes for tournament knockouts)

**Live scoreline + key-moment cards + optional commentary toggle:**

1. **Persistent header**: minute clock + scoreline + your live match rating (6.5 → 7.8 → 8.2 climbs as you contribute).
2. **Body**: key-moment cards with rich writing (8–15 per match), auto-advance with a 1.5–2s delay, or tap to skip. Each card is a *beat* (chance, goal, card, sub, tactical change, injury scare, penalty, etc.).
3. **End card**: final whistle, your stat line, MoTM badge if earned, post-match flash interview.
4. **Optional toggle**: "Live commentary feed" expands a side panel with Hattrick-style minute-by-minute lines for the deep fans who want it. Hidden by default — never block onboarding users with text wall.

This hybrid is the **only configuration that satisfies all of**: short attention spans (1–2 min per match), drama spikes (score swings hit emotionally), text-only constraint, BitLife pacing language, and the "football fan" content density expectation.

### Table Stakes (Match Presentation)

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Live updating scoreline header during match-by-match | Without it, no tension between cards | LOW | The cheapest, highest-impact UX element |
| Personal match rating (out of 10) that updates live | EA FC, FIFA, Sofascore — universal football fan language | LOW-MEDIUM | Must be calibrated against in-match events; users will compare to real-life ratings |
| Skip-to-end / fast-forward button | Some matches the user just wants resolved | LOW | Non-negotiable; absence will be cited in 1-star reviews |
| Goal celebration card (extra emotional beat when *you* score) | The single biggest dopamine moment in the game | LOW | Spend extra writing budget here — varied celebration descriptions |
| Post-match summary: stats, rating, MoTM, key events recap | Mirrors real broadcast | LOW | One screen, list format |
| Distinction between matches that happen "off-screen" (league games in season summary) and those played out (tournament knockouts) | Otherwise users feel the system is inconsistent | MEDIUM | UI should make the distinction visible — "key match incoming" announcement card |

### Differentiators (Match Presentation)

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Penalty shootout as its own micro-mode (each kick = a card, drumroll pacing) | Tournament knockouts demand this — pen shootouts are the most cinematic moment in football | MEDIUM | Slightly slower pacing, suspense beats; must be unmissable |
| Match context cards before kickoff ("Final. 80,000 fans. Your father is in the stands. Your contract expires Monday.") | Frames the match emotionally before a ball is kicked | LOW | Authored content per match-type, not per match |
| "Live tweet" sidebar from fictional football journalists during the match | Doubles as a public-image system tie-in | MEDIUM | Tone-of-voice library reused from media system |
| Variable commentary tone based on form/scoreline (commentators turn on you when you're playing badly) | Real broadcast feel | MEDIUM | Branching event-text bank by player state |

### Anti-Features (Match Presentation)

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| 90 real seconds of match (one second per minute) | "Feels realistic" | Players will not stare at a phone for 90s of passive text in a F2P game; D1 retention killer | 60–120s per knockout match with skip option |
| Letting users "make tactical decisions" during match (a pass or shoot prompt) | Players will request it loudly | Explicitly out of scope per PROJECT.md ("you ARE the player, not the coach"); pulls toward FIFA without FIFA's tech | Pre-match mindset choices (composed vs aggressive) that bias event probabilities — no in-match prompts |
| Forcing match-by-match for every game | "More content" | Destroys season pacing (a single season has 50+ games) | Match-by-match ONLY for: CL R16 onwards, WC/Euros KO rounds, domestic cup finals at top-club tier |
| Random goal generation with no narrative | Faster to build | Goals are the most emotional moment — they must be written with care | Curated celebration/goal-description bank, tagged by goal type (header, free kick, solo run, etc.) |

---

## 4. Transfers, Contracts, Agents & Negotiations

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Transfer offers from other clubs during windows | Core football fantasy | MEDIUM | Offer frequency calibrated by form + reputation + contract length remaining |
| Salary, contract length, signing bonus as the negotiable axes | Real football contracts work this way | LOW | Three sliders is enough; don't add ten more |
| Release clauses (buyout amounts) | Defining feature of La Liga / modern football; fans expect | MEDIUM | Trigger logic: if another club bids the clause, the user gets a forced decision card |
| Agent (one fixed agent per career) handling offers | Without an agent intermediary the negotiation UX feels DIY and immersion-breaks | MEDIUM | Agent quality affects offer volume and contract terms (5–10% of salary as fee — accurate to real world) |
| Accept / counter-offer / reject mechanic | Standard contract UI vocabulary | LOW-MEDIUM | Counter-offer should be limited (1–2 counters max) to avoid endless haggling |
| National team call-up as a separate event (not a transfer but a similar emotional card) | First call-up is a marquee narrative moment | LOW | First-cap card should be a milestone |
| Loyalty / squad-status bonus offer terms | Distinguishes "stay at your club for 10 years" from "mercenary" career arcs | MEDIUM | Loyalty trait affects retirement narrative and fan reception |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Agent personality & loyalty (your agent may push deals that benefit them; you can fire and rehire) | Strong narrative system, mirrors real footballer scandals (Raiola/Mendes archetypes) | MEDIUM | Hidden agent agenda makes negotiations feel alive |
| "Boyhood club" sign-on opportunity card (one-time, emotionally weighted) | Huge narrative payoff tied to creation choice | LOW | Costs only if you set up loyalty trait at creation |
| Transfer saga arcs (3–5 cards over a window — leaks, denials, medical, presentation) | Mimics how real transfers play out in media | MEDIUM | Reusable arc template; tunable for big-money moves only |
| Sell-on clauses, performance bonuses, image-rights splits | Realistic contract depth that football fans actually know about | MEDIUM | Sell-on can return money to the player years later — fun callback |
| Public negotiation pressure (declaring you want to leave) | Player-driven transfer mechanic, rare in games | MEDIUM | Costs reputation if it fails; large reward if it works |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Free-text contract negotiation (type your demands) | Sounds flexible | Impossible to validate, brittle UX, untranslatable | Slider/preset choices on each axis |
| Manage your own transfer (browse clubs, message them) | Players ask for agency | Breaks the "agent intermediates" fantasy; you're the player not the executive | Agent surfaces interested clubs; player picks among presented options |
| FIFA-style minute-resolution transfer deadline day | Sounds dramatic | Requires real-time event scheduling, complex UX | One "deadline day" card per window with surprise late offers |

**Dependency:** Transfers depend on Public Image (your reputation affects who bids) and Money (you have to know your worth). Build base reputation system before transfer market complexity.

---

## 5. Real-Shaped Football World Data

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| At least 3 tier-1 leagues with full promotion/relegation pyramids 1–2 tiers deep | Without "where could I end up" depth, all transfers feel cosmetic | HIGH | Tier-1 priority: Premier League shape, La Liga shape, Bundesliga shape, Serie A shape, Ligue 1 shape (pick 3 minimum; ideally 5 for v1 per scope) |
| Champions League / Europa League equivalents with group + knockout structure | The marquee tournaments fans care about | MEDIUM | Group stage in season summary; KO in match-by-match |
| World Cup + continental championships (Euros, Copa, AFCON, Asian Cup) on real cycle | National team career needs real-shape tournaments | MEDIUM | 2-year continental, 4-year WC cadence is the calendar spine |
| Domestic cups (FA Cup-style single-elimination per league) | Standard knockout cup with potential finals | LOW-MEDIUM | Adds 3–6 extra matches per season + a final |
| Club reputation tiers (elite / top / mid / lower) — affects what offers come | Fans need to feel the club hierarchy | MEDIUM | Drives transfer offer logic |
| FIFA-style world ranking equivalent for national teams | Affects WC seeding, expected results | LOW | Background calculation; surfaces only in qualifying scenarios |
| Calendar accuracy (Aug–May seasons in Europe, Mar–Dec in many South American leagues) | Football literacy demands it | MEDIUM | Per-region calendar variations |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Club-history flavor (rival relationships, derbies, recent decade-defining moments) | Makes signing for a specific club feel distinct | MEDIUM | Authored data per club, even with fictionalized names |
| Coefficient-style ranking that drives European spots and seeding | Authentic football detail | LOW-MEDIUM | Pure calculation; one screen of UI |
| World-event timeline (pandemics, postponed tournaments, FIFA scandals as flavor news) | Adds verisimilitude | LOW | Authored news beats; reusable across careers |
| Position-specific transfer market dynamics (strikers cost more than fullbacks; aging GKs hold value longer) | Football literacy reward | MEDIUM | Modifier table on transfer fee calculation |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Real player names at launch | Drives authenticity | Explicit legal blocker per PROJECT.md; lawsuit risk | Fictional name layer with archetype-mapping (Argentinian GOAT-archetype #7, English midfielder-archetype #12) |
| Live data updates (real-world transfers reflected in-game) | Sounds powerful | Requires backend, license, dev cost, and undermines the closed-world simulation | Snapshot world at creation; let it diverge naturally |
| Modeling every player in every squad with full attributes | Realistic | Massive content cost; mostly invisible to the player | Model squad-mate teammates at low resolution (name, role, broad rating); flesh out only the player's direct context (top-3 teammates, manager, captain, key rival) |
| Every league in the world | Completeness | Each league is 6–12 months of authored work | 3–5 marquee leagues + a "rest-of-world" abstracted catch-all |

**Hidden complexity:** League calendar generation, fixture lists, points systems, tiebreakers, qualification rules for European spots, relegation rules. This is *the* unsexy infrastructure that takes the longest to get right and is the most visible when broken.

---

## 6. Money & Lifestyle

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Salary (weekly/monthly, varies by club tier and contract) | Core economic engine | LOW | Display formats: weekly wage (UK), annual (Europe/US) — pick one, stick to it |
| Sponsorship deals (boot deal at minimum; multiple tiers — local, national, global) | BitLife has endorsements; SLS/FLS has them; players expect | MEDIUM | Tied to public image score |
| Taxes (region-dependent — playing in UK, Spain, US, UAE has different rates) | Real-world detail football fans know (Spain tax scandals are famous) | MEDIUM | Adds depth, drives "move to UAE / MLS / Saudi for tax reasons" arcs |
| Real estate purchases (houses, sometimes per location) | New Star Soccer / Soccer Life Simulator standard | LOW-MEDIUM | Houses as status symbols + recurring cost |
| Cars / luxury goods (status purchases) | Universal in this subgenre | LOW | Watches, jewelry, art collection as flavor |
| Investments (low / med / high risk with periodic returns or losses) | Money sink + replayability hook | MEDIUM | Risk of losing it all = "ruin" arc |
| Bankruptcy / financial ruin path | 60% of NBA players go bankrupt within 5 years of retirement — fans know this stat about footballers too | MEDIUM | Powerful narrative endgame; gambling addiction subsystem feeds in |
| Gambling (casino, sports betting) with addiction risk | New Star Soccer staple; FLS has it; cliché but expected | MEDIUM | Doubles as a public image risk (footballer betting scandals are real) |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Image-rights income as a separate income stream | Realistic top-tier player detail | LOW-MEDIUM | Unlocks at top tier; explains why elite players earn 3x salary |
| Tax move events (Saudi/UAE/MLS lure cards) | Topical (2023+ Saudi PL exodus); strong narrative | LOW | Reuses transfer mechanics |
| Family expense pressure (cars/houses/lifestyle for parents, siblings, children) | Real footballer struggle (Sterling, etc. supporting families) | MEDIUM | Adds emotional weight to spending |
| Charity foundation (gives reputation back; sinks money) | Public image positive feedback loop | LOW | Common at elite tier |
| Business ventures (open a restaurant, buy a club share, launch a clothing line) post-peak | Late-career money + image play | MEDIUM | Long arc, ties to retirement |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Real-money currency conversion / live exchange rates | "Realistic" | Maintenance burden, no gameplay value | Single in-game currency (£ or $); show in millions for status |
| Detailed monthly budget UI | Sounds deep | Bookkeeping is not fun; conflicts with year/season tap pacing | Annual summary line + alert cards when something significant happens |
| Crypto / NFT investment options | Topical | Ages badly, controversial, narrow appeal | Generic "high-risk investment" with abstract framing |
| Pay-to-win money boosts via IAP | F2P standard | Explicitly out of scope per PROJECT.md ("no pay-to-win") | Ads + premium ad-removal only |

**Hidden complexity:** Tax modeling per country looks easy but the moment you add country-relocation incentives, you've also added cost-of-living variance, family relocation events, and emotional cost mechanics. Scope this carefully.

---

## 7. Relationships & Family

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Dating / partner system (find, court, commit) | Core BitLife mechanic, present in every reference | MEDIUM | Relationship bar, gift mechanic, argument resolution — BitLife format works |
| Marriage with wedding event | Major life milestone | LOW-MEDIUM | Wedding is itself a content card |
| Children (model 0–4 kids; each as named entities with developing relationships) | Family is one of the four committed v1 systems per PROJECT.md | MEDIUM | Kids age with the player; events at each life stage |
| Divorce with financial consequences (alimony, asset split — *especially* relevant for footballers) | Realistic and famously expensive (Messi/Ronaldo not, but Hamilton, Tiger, etc.) | MEDIUM | Pre-nup as a choice; massive money sink without one |
| "Amantes" / affairs / cheating with discovery risk | Explicitly committed feature per PROJECT.md; rich narrative source | MEDIUM | Discovery probability scales with frequency, agent quality, media attention; consequences hit public image + relationship + sometimes money |
| Family events (parent illness, sibling drama, birth, death) | BitLife staple, drives emotional arc | MEDIUM | Authored event bank; pace through career years |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Partner career (model, influencer, athlete, teacher) affecting public image and finances | Famous footballer-WAG dynamic | MEDIUM | Partner type affects media coverage of relationship |
| Multiple simultaneous lovers with media risk (real-time tabloid pressure) | Direct execution of the "amantes" spec | MEDIUM | Tabloid sting risk scales with fame and lover count |
| Children with multiple partners / paternity scandals | Famous footballer trope (Boateng, Cristiano) | MEDIUM | Powerful narrative material; needs handling sensitivity |
| Family entourage management (taking your brother as your manager, dad as your agent — high loyalty, low competence variant) | Real footballer pattern | MEDIUM | Trade-off play: loyalty vs results |
| Parents/family seeing your career (pride/disappointment events) | Emotional payoff for first cap, first trophy | LOW | Cheap to author, high emotional return |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Explicit sexual content | Edgy appeal | App store rejection, age rating disaster | Fade-to-black framing; results not depictions |
| Dating sim minigames | "More to do" | UX cost in text-only; doesn't fit BitLife card cadence | Single-tap choice cards with relationship bar feedback |
| Polyamory / open relationships as a separate system | Realistic for some | Doubles the relationship model complexity for niche use | "Multiple lovers" via affairs mechanic already covers it |
| Modeling every family member with full BitLife depth | Sounds rich | Massive content cost for low-attention entities | Authored relationship bar + 3–5 event templates per family member type |

---

## 8. Public Image (Press, Social Media, Scandals)

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Single public-image / reputation score (visible to player) | BitLife's Fame stat is a model; without a number, players don't feel the system | LOW | One numeric stat; flavor descriptors at thresholds (unknown → cult hero → world star → icon) |
| Press conferences after key matches (good answer / safe / arrogant / explosive choices) | Standard football career game beat | MEDIUM | 3–5 response choices per press card; impact on reputation + relationships |
| Social media presence (followers grow with form + fame; posts can boost or backfire) | BitLife has a social media update; FL/SLS have versions | MEDIUM | Post-as-choice cards (tone: humble / boastful / political / charity / sponsor); reactions follow |
| Scandal mechanics (when an affair/gambling/incident becomes public) | Direct execution of project scope | MEDIUM | Trigger model: bad behavior + media attention → tabloid card → reputation drop + response choice |
| Reputation gates on sponsorship deals | Without this, image score doesn't have teeth | LOW | Sponsorship tier thresholds = clean reputation requirement |
| Apology / denial choice during scandals (BitLife model) | Genre standard | LOW | Each choice has tradeoffs; no universally correct answer |
| Publicist hire (mitigates scandal damage; recurring cost) | BitLife mechanic | LOW | Quality-of-publicist axis |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Rival feuds / beefs (explicitly named in project scope) | A "beef" is a distinct narrative arc, not a one-off card — escalating sequence | MEDIUM | Beef tracker (you vs Player X): trash-talk → on-pitch incidents → boiling-over event → resolution arc |
| Fan reception specific to your CURRENT club (different from generic reputation) | Boyhood-club fans love you, signed-from-rivals fans boo you | MEDIUM | Per-club fan-relationship subscore |
| Different press tones by region (English tabloids vs Spanish press vs Italian press) | Realistic flavor | MEDIUM | Voice library per region; same incident reads differently by outlet |
| Documentary / autobiography opportunity at late career | Money + reputation event | LOW | Single late-career card with ripple effects |
| Political stance choices (BLM-style activism, country protest, etc.) with double-edged consequences | Modern football reality | MEDIUM | Strong narrative material but needs careful authoring |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Real social network integration (post to actual Twitter/Instagram) | Sounds modern | Privacy, security, API hell, and undermines closed-world sim | Fictional in-game social platform |
| Fully simulated comment-section text generation per post | Sounds dynamic | Hard to do well; either generic or AI-cost-bearing | Aggregate reaction stats + a handful of authored top comments |
| User-named real-world politics as content | Topical | Ages, polarizes, distracts from football | Fictional in-game political analogs only |

**Dependency note:** Public image must be in place *before* monetary sponsorship tiers and *before* relationship discovery scandals have teeth. Build the image score early.

---

## 9. Health & Body (Injuries, Recovery, Mental Health, Doping, Discipline)

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Injury system with severity tiers (knock → 2-week strain → 3-month muscle tear → season-ending ACL → career-ending) | The single most impactful thing that can happen to a real footballer | MEDIUM | Injury probability scales with age, intensity, partying, fatigue |
| Recovery period (out for X matches/months) with optional aggressive rehab risk | Standard football game model | LOW | Aggressive rehab = faster return + reinjury risk |
| Physical condition / fitness stat that decays without training, recovers with rest | Universal football game stat | LOW | Drives form modifier |
| Age-based decline curve | Football is brutally age-aware; without this, careers feel infinite | MEDIUM | Peak ~27, decline ~31 for most positions, GK later; visible in attribute drift |
| Partying / discipline binary choice paradigm (BitLife + New Star both have this) | Defining trade-off mechanic | LOW-MEDIUM | Party → relationship/image gains + fitness drop; discipline → fitness gain + lower social score |
| Mental health stat (separate from physical) | Modern football fully embraces this (Sky Sports, PFA stats) | MEDIUM | Triggered by: form slumps, scandals, family events, career disappointments; therapy is a sink |
| Diet / nutrition choices (light system — not a calorie tracker) | New Star Soccer's nutrition system shows the pattern; BitLife handles it as a single Mind & Body action | LOW | Three to five choice levels max |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Surgery system (career-extending procedures with risk) | Real (Kaká's recoveries, Wilshere's ankles) | MEDIUM | Major procedure cards with binary outcomes |
| Doping system with detection risk + ban consequences | Football reality (Pogba, etc.); juicy narrative | MEDIUM | Performance boost + ban risk; long shadow on career |
| Burnout / mental health break (extended absence with reputation cost) | Modern, topical | MEDIUM | Authored arc; ties to family + image systems |
| Re-injury narrative (your bad ankle is a permanent character trait) | Realistic and emotional | LOW-MEDIUM | Flag persists; recurrence chance elevated |
| Eating disorder / addiction (alcohol, gambling) tied to mental health | Heavy but realistic | MEDIUM | Sensitive content; needs careful authoring; can be opted out |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Daily fitness tracker / workout minigame | Fitness-app crossover appeal | Conflicts with season pacing; tedious | Seasonal training intensity choice |
| Detailed body part injury (left calf vs right calf) | Sounds realistic | High UX cost for low gameplay value | Body region granularity (legs / back / head / chronic) is enough |
| Realistic doping protocols | Detail enthusiasts | Risky content territory | Abstracted "PED" choice card |

**Dependency note:** Health system requires age curve, training system, and mental health hooks into the family/image systems. Build the physical layer first, then add mental health as a second pass.

---

## 10. Post-Retirement Life + Lightweight Coaching

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Retirement event (chosen or forced by injury/decline) with tributes/farewell match | BitLife retires you; here it should be a marquee narrative moment | LOW | Authored farewell event |
| Continued life after retirement (BitLife model — keep tapping years) | Direct project requirement | LOW | Existing year-tap loop continues |
| Coaching career path (assistant → youth → first-team head → international) | Direct project requirement; lightweight per scope | MEDIUM | Lower-resolution than playing career; season-summary only, no match-by-match |
| Pundit/commentator path as alt post-career | BitLife has it (sports commentator); easier than coaching | LOW | Income + light reputation only |
| Hall of Fame induction event for elite careers | Career capstone milestone | LOW | Trigger threshold on awards count |
| Death event (BitLife model — life ends, score totals shown) | Defining BitLife mechanic, project keeps it | LOW | End-of-life summary screen with career stats + life stats |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Multiple post-career paths visible at retirement (coach / pundit / business / charity / politics / quiet life) | Frames retirement as a *new* career choice | MEDIUM | Light branching with distinct mechanics per path |
| Legacy stats screen (where do you rank vs all-time? top scorer for club/country?) | Powerful endgame motivation | LOW | Just leaderboards, but emotionally weighty |
| Children entering football (your kid becomes a player) — opt-in continued career as their dad | Strong replayability hook; cheaper than full second career | MEDIUM | Father-figure role with limited input |
| Coaching your former club / national team narrative loop | "Come home" arc resonates | LOW | Triggered offer event |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Full management mode (Football Manager-depth coaching career) | "I want to keep playing as long as possible" | Explicitly out of scope per PROJECT.md ("coaching exists only as a lightweight post-retirement extension") | Season-summary coaching only — wins/losses/trophies, no tactics |
| Playing as your own son/daughter from the start of their career | Sequel hook | Doubles the implementation surface; not requested for v1 | Mention son's career in news flashes only |
| Cryogenic / immortality / fantasy paths | BitLife has them | Tonal mismatch with realistic football game | None — keep the world grounded |

---

## 11. Replayability Hooks

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Achievements / ribbons / badges (BitLife has hundreds; users chase them) | Genre standard; BitLife and Retro Bowl both monetize on achievement chasing | LOW-MEDIUM | Start with 50–100 achievements; expand post-launch |
| Multiple save slots (concurrent careers) | Users want to A/B different careers in parallel | LOW | Critical for "let me try a goalkeeper next" experimentation |
| New career start with knowledge of how the world works | The core BitLife reroll loop | LOW | No mechanical cost; emerges from systems |
| Stat tracking across all careers (career total goals, Ballon d'Ors won, etc.) | Meta-progression reward | LOW | Persistent stats independent of any single career |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Difficulty / starting-context modifiers (e.g. start in 4th tier; start in war zone; start with a chronic injury) | BitLife sells country/origin variety; framing this as a *challenge* drives reroll loop | MEDIUM | "Hard career" presets unlocked by achievement |
| Career-aggregate leaderboards (best season rating, fastest Ballon d'Or, most cups in single career) | Without leaderboards there's nothing to chase post-Ballon d'Or | MEDIUM | Local leaderboards (no backend needed) |
| Seeded careers (share a seed code so two players can play "the same world") | Social hook without multiplayer | MEDIUM | Cheap viral mechanic |
| "Iron man" mode (one save slot, no rerolls) | Hardcore subset wants this | LOW | Mode flag at creation |
| Cosmetic unlocks for completing careers (UI themes, badge icons, name flairs) | Light reward economy without pay-to-win | LOW-MEDIUM | Ties to F2P monetization without crossing the pay-to-win line |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Online leaderboards | Drives competition | Requires backend, account system, anti-cheat; explicitly out of scope for v1 per PROJECT.md (single-player only) | Local leaderboards only |
| Multiplayer/co-op career | Frequently requested | Out of scope per PROJECT.md | Seed sharing for asynchronous comparison |
| Daily challenges with rewards | Common F2P pattern | Requires server-side seed distribution; encourages habit not enjoyment | Career achievements only |

---

## 12. Onboarding & First-Session Feel (Critical)

**Industry benchmark:** F2P games with 9+ minute first sessions get 31% D1 retention; under 9 minutes get 20%. **Target the 10–20 minute first session.** Lose users in the first 2 minutes and 20% of installs churn.

### Recommended First 10 Minutes

**0:00–0:30 — Hook (no tutorial)**
- Tap "Start". Auto-rolled origin appears immediately with a one-line story: "You are Mateo Silva. Born in São Paulo, 2010. Your father played in the local third division. Your mother runs a bakery."
- Big visible "Reroll" button. No friction.

**0:30–2:00 — First decisions**
- Three rapid-fire formative-years cards: "You're 8. Sign up for the local club academy or play street football?" "You're 10. Your school wants you to focus on studies. Argue with your parents?" "You're 12. A scout from a bigger club is watching. Show off or stay disciplined?"
- Each card has 2–3 choices, immediate feedback ("Your dribbling +2"), no consequences yet that punish bad choices.

**2:00–4:00 — Career creation reveal**
- At 14–16, your position crystallizes based on choices. Surface the attribute panel for the first time *after* the player has made choices that shaped it (this is more satisfying than choosing attributes cold).
- First contract offer card. Sign with the local club. Camera moment.

**4:00–7:00 — First season speed-run**
- Auto-progress through your first youth season at high pacing. Maybe 6–8 short events: first goal, first mistake, manager pep talk, teammate friendship beginning, first salary, buying your mother a gift.
- End-of-season summary card. First "wow, I'm a footballer" moment.

**7:00–10:00 — First real choice with stakes**
- A transfer offer comes in from a bigger club. Real fork in the road. Stay loyal to local club (boyhood vibes) or leap to bigger stage. Either way is valid; the consequence framing teaches that decisions matter.
- *Then* introduce the four life systems UI (relationships, money, image, health) explicitly. Up to this point they've been silent. Now they appear.

**10:00+ — Free play**
- User is now driving. Has experienced: rolling, choosing, attribute growth, a contract, a transfer decision, a season summary, and one stake-having moment.

### Table Stakes (Onboarding)

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Sub-2-minute time-to-first-meaningful-choice | F2P retention demands it | LOW | Architectural: no signup, no settings before play |
| Reroll button visible immediately on origin screen | Without it, users churn on a bad roll | LOW | Critical |
| No mandatory tutorial overlay | Modern F2P best practice — learn by doing | MEDIUM | Inline hints only |
| First 10 minutes ending on a stakes-having choice | Anchors emotional investment | MEDIUM | Authored arc, not procedural |
| Save automatically (cloud later, local v1) | Mobile-game standard | LOW | Don't make the user think about it |

### Differentiators (Onboarding)

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| Reading the player's choices in onboarding to flavor their attribute distribution | Makes the first 5 minutes feel like character creation through play, not menus | MEDIUM | Strong feel; modest implementation cost |
| Skip-to-debut button for repeat players | Returning users (any reroll) shouldn't sit through onboarding | LOW | Critical for replayability |
| First-career special-arc flavor ("Your father is proud of you" beats are more frequent in first career) | Heightens emotional onboarding | LOW | One-time flag |

### Anti-Features (Onboarding)

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| 10-screen "how to play" tutorial | Designers want clarity | Players skip and miss it anyway; lose D0 retention | Just-in-time inline hints on first card type |
| Account signup / email gate before first game | Marketing wants it | Catastrophic for F2P D0 retention | Optional account sync prompt much later |
| Ad before first match | Monetization wants it | Worst possible F0 impression | First ad after first meaningful career milestone (5–8 minutes in) |
| Locked content gating ("complete career to unlock GK position") | Engagement-loop thinking | Frustrates users who want to try the niche thing immediately | All positions and countries available from career 1 |

---

## Feature Dependencies

```
                            [Career Creation]
                                   │
                ┌──────────────────┼──────────────────┐
                ▼                  ▼                  ▼
        [Season Calendar]   [Stats System]     [Country/Club Data]
                │                  │                  │
                │                  └────┬─────────────┘
                ▼                       ▼
        [Match Outcome Engine]   [Reputation Score]
                │                       │
                ├───────────┬───────────┤
                ▼           ▼           ▼
        [Match Presentation] [Public Image] [Transfer Market]
                │                  │            │
                │                  ├──requires──┘
                │                  ▼
                │           [Sponsorships]──┐
                ▼                  │        ▼
        [Awards & Recognition]     │   [Money System]
                                   │        │
                                   │        ▼
                                   │   [Lifestyle Purchases / Investments / Gambling]
                                   │
                                   ▼
                           [Scandals & Beefs]──┐
                                               │
                ┌──────────────────────────────┤
                ▼                              ▼
        [Relationships]──────affairs────►[Discovery & Scandal]
                │
                ▼
        [Family Events]

[Health System]───┬──────►[Form & Match Modifier]
                  │
                  └──────►[Mental Health]◄──[Family / Image Stressors]

[Retirement]──►[Post-Retirement Paths]──►[Coaching | Pundit | Business | Quiet Life]
                                                │
                                                ▼
                                          [Death / Life Summary]

[Replayability Layer]──spans across all systems──►[Achievements | Save Slots | Aggregate Stats]
[Onboarding Layer]──foundational entry point for everything above
```

### Critical Dependencies

- **Public Image must exist before Sponsorships have teeth** — and before Transfer Market offers can be modulated by reputation.
- **Reputation must exist before Scandals can have consequences** — without a score to lose, scandal cards are toothless.
- **Match outcomes must exist before Awards** — Ballon d'Or candidacy logic depends on goals/assists/ratings being real.
- **Calendar must exist before Transfer Windows** — windows are calendar segments.
- **Age curve must exist before Retirement triggers naturally** — without decline mechanics, retirement is a choice without weight.
- **Onboarding cannot be designed until all four life systems exist in some form** — first session must introduce them, even if minimally.

### Conflict-Like Tensions

- **Spectator match presentation vs. user attention budget** — every minute of match presentation eats into the year-per-tap pacing identity. These two are not enemies but their balance is the project's single hardest design call.
- **Realism vs. F2P pacing** — a literal real football calendar has 50+ matches per season; the F2P loop wants seasons resolved in 30–90 seconds outside of marquee matches.
- **Single-career depth vs. BitLife reroll mentality** — the project commits to "one meaningful career per save" + post-retirement, but BitLife users have trained themselves to reroll. Achievement system must reward both styles.

---

## MVP Definition

### Launch With (v1) — Solid MVP per project scope

**Career layer (must work end-to-end debut → death):**
- [ ] Career creation: origin roll, position, attribute distribution from choices
- [ ] Season-by-season simulation with end-of-season summaries
- [ ] Match-by-match presentation (hybrid: scoreline header + key-moment cards) for CL/EL knockouts, WC/Euros knockouts, domestic cup finals
- [ ] Penalty shootout micro-mode
- [ ] Training (seasonal focus + intensity)
- [ ] Age-based attribute curves with retirement trigger
- [ ] Awards (Top Scorer, Team of the Season, Ballon d'Or, MoTM)

**Football world (real-shaped, fictional names at release):**
- [ ] 3 marquee leagues with full season + cup + tier-2 promotion/relegation
- [ ] Champions League / Europa League analogs with group + KO
- [ ] National teams + World Cup + continental championships
- [ ] Club tier system driving transfer offer logic

**Transfers & contracts:**
- [ ] Transfer windows (summer + winter)
- [ ] Agent intermediation
- [ ] Salary + bonus + length + release clause negotiation
- [ ] National team call-up events

**Money & lifestyle (all 4 life systems committed in PROJECT.md):**
- [ ] Salary + sponsorship income
- [ ] Sponsorship tiers gated by public image
- [ ] Real estate + car purchases as status sinks
- [ ] Investment + gambling with risk-of-ruin

**Relationships & family:**
- [ ] Dating + marriage + children + divorce
- [ ] Affairs / "amantes" with discovery risk
- [ ] Family events (parents, siblings, kids' milestones)

**Public image:**
- [ ] Reputation score + visible tier
- [ ] Press conferences + social media post choices
- [ ] Scandal events with response choices
- [ ] Beefs (rivalries) as escalating narrative arcs
- [ ] Publicist hire

**Health & body:**
- [ ] Injury system with severity tiers + recovery
- [ ] Fitness stat + age decline
- [ ] Party vs discipline trade-off
- [ ] Mental health stat

**Post-retirement:**
- [ ] Retirement event + continued life
- [ ] Lightweight coaching path (season-summary only)
- [ ] Death event + life summary

**Replayability:**
- [ ] Multiple save slots
- [ ] Achievements (50–100 at launch)
- [ ] Reroll button at creation
- [ ] Cross-career aggregate stats

**Onboarding:**
- [ ] Sub-2-minute time-to-first-choice
- [ ] No mandatory tutorial
- [ ] First-10-minutes authored arc
- [ ] Skip-to-debut for repeat careers

**Monetization (per PROJECT.md):**
- [ ] Interstitial ads between events
- [ ] Rewarded ads (optional, e.g. "watch ad to reduce injury rehab time")
- [ ] Premium one-time IAP to remove ads

### Add After Validation (v1.x)

- [ ] More leagues (4th, 5th, 6th)
- [ ] Doping system
- [ ] Documentary / autobiography late-career events
- [ ] Charity foundation
- [ ] Transfer saga arcs (multi-card)
- [ ] Children entering football
- [ ] Cosmetic unlocks
- [ ] Seeded careers (shareable codes)
- [ ] Spanish localization (per PROJECT.md "after v1 traction is validated")

### Future Consideration (v2+)

- [ ] Additional languages
- [ ] Cloud save sync
- [ ] Online leaderboards
- [ ] Daughter/son continued career as standalone mode
- [ ] Iron man mode
- [ ] Custom commentary voice via TTS (accessibility + immersion)

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---|---|---|---|
| Match presentation for KO knockouts (hybrid) | HIGH | HIGH | P1 |
| Season loop + calendar | HIGH | HIGH | P1 |
| Career creation + reroll | HIGH | LOW | P1 |
| Onboarding 10-minute arc | HIGH | MEDIUM | P1 |
| Transfer market + agents | HIGH | MEDIUM | P1 |
| Real-shaped football world (3 leagues + UCL + WC) | HIGH | HIGH | P1 |
| Public image + scandals | HIGH | MEDIUM | P1 |
| Relationships + affairs system | HIGH | MEDIUM | P1 |
| Money + sponsorships + lifestyle | HIGH | MEDIUM | P1 |
| Health + injuries + age | HIGH | MEDIUM | P1 |
| Retirement + lightweight coaching | MEDIUM | MEDIUM | P1 |
| Achievements (50–100) | HIGH | LOW | P1 |
| Penalty shootout micro-mode | HIGH | LOW | P1 |
| Press conferences + media tone | MEDIUM | MEDIUM | P2 |
| Rival/beef arcs | MEDIUM | MEDIUM | P2 |
| Documentary / autobiography events | LOW | LOW | P2 |
| Doping system | MEDIUM | MEDIUM | P2 |
| Transfer saga multi-card arcs | MEDIUM | MEDIUM | P2 |
| Mental health break events | MEDIUM | MEDIUM | P2 |
| Seeded career sharing | LOW | MEDIUM | P3 |
| Children entering football | MEDIUM | MEDIUM | P3 |
| Cloud save | MEDIUM | HIGH | P3 |
| Online leaderboards | LOW | HIGH | P3 |

---

## Competitor Feature Analysis

| Feature | BitLife (footballer path) | New Star Soccer | Soccer Life Simulator / FLS | EA FC Player Career | Hattrick | Our Approach |
|---|---|---|---|---|---|---|
| Match presentation | Single result text line | Interactive shot minigame | Mix of skip + minigame | Full 3D matches | Pure text play-by-play | Hybrid: scoreline header + key-moment cards + optional text feed |
| Career creation | Random + reroll | Pick country/club/position | Avatar + name | Origin Story + archetypes | Manager not player | Roll + reroll + choice-shaped attributes |
| Position depth | Generic "athlete" | All positions | Limited | Full | Manager-perspective | Full position tree with sub-roles |
| Transfer market | Light (one offer card) | Yes, with agents | Yes | Deep | Yes (transfer list) | Deep — windows, agents, release clauses, sagas |
| Real leagues/clubs | None | Generic | Generic | Licensed | Generic | Real-shaped, fictional names |
| Money / lifestyle | Yes (full BitLife stack) | Yes (cars, casinos, gf) | Yes (apartment, gambling) | Light | None | Full — salary, sponsors, real estate, gambling, ruin |
| Relationships | Yes (BitLife full) | Light (girlfriend) | Yes (girlfriend, arguments) | None | None | Full — partners, lovers, marriage, kids, divorce |
| Public image | Yes (Fame stat) | Light | Light | Personality | None | Full — score, press, social media, scandals, beefs |
| Health / injury | Yes (BitLife generic) | Yes (stamina, injury) | Yes | Yes | Yes (injuries) | Full — physical + mental + party/discipline |
| Spectator-only matches | Yes (default) | No | Partial | No | Yes (always) | Yes (default, KO match-by-match) |
| Post-retirement | Yes (BitLife full) | Limited | Limited | Pundit/Manager path | N/A | Full BitLife-style + lightweight coaching |
| Replayability | High (rerolls + achievements) | Medium | Medium | Medium | Low (single career, slow) | High (achievements + save slots + aggregate stats) |

---

## Sources

### BitLife mechanics (footballer career, fame, relationships, social media)
- [Sports — BitLife Wiki](https://bitlife-life-simulator.fandom.com/wiki/Sports)
- [Relationships — BitLife Wiki](https://bitlife-life-simulator.fandom.com/wiki/Relationships)
- [Stats/Fame — BitLife Wiki](https://bitlife-life-simulator.fandom.com/wiki/Stats/Fame)
- [Cheating — BitLife Wiki](https://bitlife-life-simulator.fandom.com/wiki/Cheating)
- [BitLife Social Media Update Guide — Level Winner](https://www.levelwinner.com/bitlife-social-media-update-guide-how-to-become-internet-famous-through-the-all-new-social-media-update/)
- [How To Get the Ballon d'Or Award in BitLife — Twinfinite](https://twinfinite.net/guides/how-get-ballon-dor-award-bitlife/)
- [How to Become a Professional Soccer Player in BitLife — Prima Games](https://primagames.com/tips/how-to-become-a-professional-soccer-player-in-bitlife)
- [Career Collections — BitLife Wiki](https://bitlife-life-simulator.fandom.com/wiki/Career_Collections)

### Football-life-sim reference titles
- [New Star Soccer — Features](https://newstar-soccer.com/features.html)
- [Soccer Life Simulator — App Store](https://apps.apple.com/us/app/soccer-life-simulator/id6670528564)
- [Football Life Simulator — Steam](https://store.steampowered.com/app/3158270/Football_Life_Simulator/)
- [Football Career 2026 — Google Play](https://play.google.com/store/apps/details?id=com.smithdev.soccercareer2025)
- [Football Player Career Simulator — Retrofootball](https://retrofootball.io/football-player-career-simulator)
- [Football Story — Steam](https://store.steampowered.com/app/757550/Football_Story/)

### Match presentation / text-based sports sims
- [Hattrick Match Engine Wiki](https://wiki.hattrick.org/wiki/Match_engine)
- [Hattrick New Match Engine Details](https://wiki.hattrick.org/wiki/New_Match_Engine_Details)
- [tXtFL Text-Based Football Simulator](https://textflex.com/txtfl/)
- [The Designer's Notebook: How to Write Sports Commentary — Game Developer](https://www.gamedeveloper.com/audio/the-designer-s-notebook-how-to-write-sports-commentary)
- [Designing for Automated Sports Commentary Systems — ACM](https://dl.acm.org/doi/10.1145/3639701.3656323)

### EA FC / FIFA Player Career
- [EA SPORTS FC 26 Pitch Notes — Career Mode Deep Dive](https://www.ea.com/games/ea-sports-fc/fc-26/news/pitch-notes-fc26-career-mode-deep-dive)
- [EA SPORTS FC 25 Player Career Mode Guide — KeenGamer](https://www.keengamer.com/articles/guides/ea-sports-fc-25-player-career-mode-guide-level-up-fast-origin-story-live-start/)

### Football contracts & transfers (real-world basis)
- [What Is A Release Clause In Soccer — Jobs In Football](https://jobsinfootball.com/blog/release-clause-in-soccer/)
- [What's in a soccer contract — ESPN](https://www.espn.com/soccer/story/_/id/38291291/whats-contract-salary-add-ons-transfer-fee-more)
- [How football transfers actually work — Reevaldo](https://www.reevaldo.com/story/football-contract-transfer-negotiations)
- [Transfer Window — Wikipedia](https://en.wikipedia.org/wiki/Transfer_window)
- [The Football Transfer Window: 2025 Explained — Agents FC](https://www.agentsfc.com/posts/the-football-transfer-window-2025-explained)

### Footballer finances & lifestyle (real-world basis)
- [How Do Soccer Players Invest Their Earnings — iFave](https://ifave.com/blog/Soccer-player-investments)
- [Why Professional Athletes Need to Think About Money Differently — City National Bank](https://www.cnb.com/business-banking/insights/athlete-financial-planning.html)

### Football mental health & injuries (real-world basis)
- [How injury carries mental trauma — Sky Sports](https://www.skysports.com/football/news/11661/11990386/how-injury-carries-mental-trauma-psychological-rehab-key-for-recovery)
- [50 Years of Research on the Psychology of Sport Injury — PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11258162/)

### F2P mobile onboarding & retention
- [How first session length impacts gamer performance in F2P — PocketGamer.biz](https://www.pocketgamer.biz/comment-and-opinion/64383/sponsored-how-first-session-length-impacts-gamer-performance-in-f2p/)
- [10 Tips For A Great First Time User Experience (FTUE) — GameAnalytics](https://www.gameanalytics.com/blog/tips-for-a-great-first-time-user-experience-ftue-in-f2p-games)
- [Why Does Retention Drop in Mobile Games — Medium](https://medium.com/@ismetsukruataman/why-does-retention-drop-in-mobile-games-d2e741c24fac)

### Replayability & achievements
- [What is Prestige? Life Simulator 3 — AppGamer](https://www.appgamer.com/life-simulator-3/answers/19212-what-is-prestige)
- [20 Best Life Simulation Games to Play in 2026 — Cozy Game Reviews](https://cozygamereviews.com/best-life-simulation-games/)

---

*Feature research for: FootballLegend (BitLife-style footballer life-sim, mobile, F2P)*
*Researched: 2026-05-19*
