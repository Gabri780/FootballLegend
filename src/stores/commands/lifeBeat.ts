import { useCareerStore, persistCareerNow } from '@/stores/careerStore';
import type { PendingLifeEvent, LifeEventView } from '@/stores/careerStore';
import { Rng } from '@/domain/rng';
import { runLifeBeat } from '@/domain/events/engine';
import { applyEffects } from '@/domain/events/apply';
import type { EffectT } from '@/domain/events/dsl';
import type { EventDefT } from '@/domain/events/eventDef';
import { settleMonth, type LifestyleTag } from '@/domain/life/money/ledger';
import { tickSponsors } from '@/domain/life/image/sponsors';
import { loadLeague } from '@/content/leagueProvider';
import { loadEventCorpus } from '@/content/events/eventCorpus';
import type { LifeStateV3T } from '@/persistence/schema';
import type { SelectedEvent } from '@/domain/events/select';

/**
 * 03-05 — the lifeBeat command (PATTERNS §"lifeBeat.ts": the EXACT advanceMatchday
 * command envelope). This is the SINGLE entry point for BOTH the neutral derived
 * "Live a month" beat (D-01) AND every proactive Life-tab action (D-02 mixed
 * agency) — there is NO per-action command file. `resolveLifeEvent` is CO-LOCATED
 * here because 03-06's key_link points at this exact path.
 *
 * Envelope (mirrors advanceMatchday): resume Rng.fromSnapshot(rngState) → build
 * the read-model from careerStore.life + player + world → (optionally) apply the
 * proactive action's THIN pre-effect → settle the ledger + tick sponsors →
 * runLifeBeat → write life' via setLife → enqueue interrupts (major) / badges
 * (minor) → setRngState(rng.snapshot()) → void persistCareerNow().
 *
 * Determinism (Pitfall 1): runLifeBeat / the ledger / proactive pre-effects all
 * consume the NAME-DERIVED life sub-streams (rng.lifeRoll / rng.sponsor / ...),
 * which draw ZERO base-stream values — so a life beat NEVER advances baseState
 * (it stays 3) and the SC5-pinned match/golden streams are unperturbed.
 *
 * Boundary: imports stores/domain/content only — never src/ui (the modal/Life-tab
 * dispatch INTO this command; the command never reaches back into the UI).
 */

/** The proactive Life-tab actions (D-02). Image is reactive-only (D-10) — no action. */
export type LifeAction = 'party' | 'train' | 'invest' | 'buy' | 'date';

/**
 * The THIN, fixed pre-effect for each proactive action — a small `Effect[]` run
 * via applyEffects BEFORE the shared runLifeBeat pipeline (D-02). Concentrated in
 * Money / Health / Relationships (NO image action — D-10):
 *  - invest → grant an investment decision (sets `granted_investment`).
 *  - buy    → grant an asset-purchase decision (sets `granted_asset`).
 *  - party  → set a recklessness/lifestyle flag that feeds affair-risk.
 *  - train  → a mild proneness nudge down (a fit, training player).
 *  - date   → grant a partner candidate (the relationship hook).
 */
const ACTION_PRE_EFFECTS: Record<LifeAction, EffectT[]> = {
  invest: [{ op: 'grant_entity', kind: 'investment' }],
  buy: [{ op: 'grant_entity', kind: 'asset' }],
  party: [{ op: 'set_flag', flag: 'partied_recently', value: true }],
  train: [{ op: 'adjust_proneness', delta: -0.02 }],
  date: [{ op: 'grant_entity', kind: 'partner' }],
};

/**
 * Derive a lifestyle burn tag from the life state. A thin, deterministic mapping
 * for THIS plan (the real lifestyle-spend model is a 03-06/03-07 concern): a
 * player who partied recently or owns luxury assets burns 'lavish'; an elite-diet
 * frugal player 'modest'; otherwise 'normal'.
 */
function lifestyleTagFor(life: LifeStateV3T): LifestyleTag {
  if (life.flags.partied_recently || life.money.assets.some((a) => a.kind === 'luxury')) {
    return 'lavish';
  }
  if (life.health.lifestyle.diet === 'elite' && life.money.assets.length === 0) {
    return 'modest';
  }
  return 'normal';
}

/** The player's league income-tax country (drives settleMonth's per-league tax). */
function leagueCountryFor(): string {
  const c = useCareerStore.getState();
  const world = c.world;
  const player = c.player;
  if (!world || !player) return 'country.NL';
  // Find the league id from the PERSISTED world (no need to rebuild the live world).
  const clubId = player.contract.clubId;
  const lid = Object.values(world.leagues).find((l) => l.clubs.includes(clubId))?.leagueId;
  if (!lid) return 'country.NL';
  try {
    return loadLeague(`league.${lid}`).country;
  } catch {
    return 'country.NL';
  }
}

/**
 * 03-08 (Gap 1) — load the authored, Zod-validated event corpus for the LIVE beat
 * pipeline. The RN-safe loader (src/content/events/eventCorpus.ts) statically
 * imports + parses the shipped 163-event corpus, so the running game fires real
 * life events. The life sub-streams (rng.lifeRoll) are name-derived and draw ZERO
 * base-stream values, so wiring the corpus does not perturb baseState (stays 3) or
 * the SC5-pinned match/career/offers golden snapshots.
 */
function loadEventDefs(): EventDefT[] {
  return loadEventCorpus();
}

/** Map a runLifeBeat interrupt (SelectedEvent) into the store's PendingLifeEvent. */
function toPendingLifeEvent(sel: SelectedEvent): PendingLifeEvent {
  return {
    eventId: sel.def.id,
    bodyKey: `${sel.def.bodyKey}.${sel.variantIndex}`,
    choices: sel.def.choices.map((ch, i) => ({
      labelKey: ch.labelKey,
      choiceIndex: i,
      effects: ch.effects,
    })),
  };
}

/** Map an auto-resolved minor event (SelectedEvent) into a badge-queue view. */
function toLifeEventView(sel: SelectedEvent): LifeEventView {
  return {
    eventId: sel.def.id,
    systemId: sel.def.systemId,
    bodyKey: `${sel.def.bodyKey}.${sel.variantIndex}`,
  };
}

/**
 * Run ONE life beat. `action` undefined = the neutral derived "Live a month" beat
 * (D-01); a defined action = a PROACTIVE Life-tab choice (D-02) that applies a thin
 * pre-effect before the shared pipeline. Both paths route through THIS command.
 */
export function runLifeBeatCommand(action?: LifeAction): void {
  const career = useCareerStore.getState();
  const { player, world, life, rngState } = career;
  if (!player || !world || !life || !rngState) return;

  // (1) Resume the deterministic stream from the persisted snapshot.
  const rng = Rng.fromSnapshot(rngState);

  // (2) Proactive pre-effect (D-02): apply the action's thin Effect[] FIRST, then
  //     run the same runLifeBeat pipeline. lifeRoll is name-derived (zero base draws).
  let working = life;
  if (action) {
    const pre = applyEffects(working, ACTION_PRE_EFFECTS[action], rng.lifeRoll, {
      beatIndex: working.beatIndex,
    });
    working = pre.life;
  }

  // (3) Settle the monthly ledger (D-18) — wage take-home (per-league tax) + sponsor
  //     income − lifestyle burn − upkeep. The lines reconcile to the net delta.
  const settlement = settleMonth(working.money, leagueCountryFor(), {
    lifestyle: lifestyleTagFor(working),
  });
  // (4) Tick sponsors (age deals one beat; expire at 0).
  const sponsorTick = tickSponsors(working.money.sponsors);
  working = {
    ...working,
    money: {
      ...working.money,
      netWorth: settlement.netWorth,
      sponsors: sponsorTick.active,
    },
  };

  // (5) The shared engine beat (selects + auto-resolves minor, returns major
  //     interrupts, increments beatIndex). The wired 163-event corpus (03-08) now
  //     drives real authored life events on this live path.
  const defs = loadEventDefs();
  const beat = runLifeBeat(working, player, world, rng, defs);

  // (6) Write life', enqueue interrupts (major) / badges (minor).
  useCareerStore.getState().setLife(beat.life);
  // 04-03 (PERS-02) — buffer EVERY surfaced life event for this season so it
  // flushes to the SQLite `life_beat` table at season close (unlimited scroll-back).
  // Use the pre-increment beatIndex (the beat this event belongs to).
  const beatOrdinal = working.beatIndex;
  if (beat.interrupts.length > 0) {
    // Surface the first major event as the modal interrupt (D-06); any further
    // majors this beat queue as badges so none are lost.
    useCareerStore.getState().setPendingLifeEvent(toPendingLifeEvent(beat.interrupts[0]));
    for (const major of beat.interrupts) {
      useCareerStore.getState().recordSeasonLifeBeat(toLifeEventView(major), beatOrdinal);
    }
    for (const extra of beat.interrupts.slice(1)) {
      useCareerStore.getState().enqueueLifeBadge(toLifeEventView(extra));
    }
  }
  for (const minor of beat.minorEvents) {
    const view = toLifeEventView(minor);
    useCareerStore.getState().enqueueLifeBadge(view);
    useCareerStore.getState().recordSeasonLifeBeat(view, beatOrdinal);
  }

  // (7) Re-snapshot the Rng + persist the durable v3 envelope. baseState stays 3
  //     (life streams are name-derived), so resume + golden are unperturbed.
  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();
}

/**
 * Resolve the currently-pending MAJOR life event by applying the chosen choice's
 * effects (applyEffects) and clearing the pending event (D-06). CO-LOCATED here —
 * 03-06's key_link expects resolveLifeEvent at src/stores/commands/lifeBeat.ts.
 */
export function resolveLifeEvent(choiceIndex: number): void {
  const career = useCareerStore.getState();
  const { life, pendingLifeEvent, rngState } = career;
  if (!life || !pendingLifeEvent || !rngState) return;

  const choice =
    pendingLifeEvent.choices.find((c) => c.choiceIndex === choiceIndex) ??
    pendingLifeEvent.choices[choiceIndex];
  if (!choice) {
    // Defensive: an out-of-range choice just clears the interrupt (Rule 2).
    useCareerStore.getState().clearPendingLifeEvent();
    return;
  }

  const rng = Rng.fromSnapshot(rngState);
  const res = applyEffects(life, choice.effects, rng.lifeRoll, { beatIndex: life.beatIndex });

  useCareerStore.getState().setLife(res.life);
  useCareerStore.getState().clearPendingLifeEvent();
  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();
}
