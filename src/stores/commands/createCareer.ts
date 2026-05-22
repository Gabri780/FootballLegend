import { useCareerStore, persistCareerNow, setActiveSlot } from '@/stores/careerStore';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import type { Position } from '@/domain/attributes/schema';
import type { Specialty } from '@/domain/creation/specialty';
import { Rng } from '@/domain/rng';
import { loadLeague } from '@/content/leagueProvider';
import { resetTo } from '@/platform/navigationRef';
import { readSlotIndex } from '@/persistence/slotIndex';
import type { WorldStateV2T } from '@/persistence/schema';

// D-12 — at most three save slots. A new career claims the lowest free slot id so
// it never clobbers an existing career; if all three are occupied, fall back to
// slot 0 (slot-full creation UX is tracked separately and out of scope here).
const MAX_SLOTS = 3;

/** Lowest slot id in 0..MAX_SLOTS-1 not present in the index (else 0 when full). */
function firstFreeSlot(): number {
  const { slots } = readSlotIndex();
  for (let id = 0; id < MAX_SLOTS; id++) {
    if (!(id in slots)) return id;
  }
  return 0;
}

export interface CreateCareerPayload {
  /** The validated raw player name (Confirm screen ran RawPlayerName already). */
  rawName: string;
}

/**
 * Derive a stable string seed. crypto.randomUUID() when available (RN 0.83 /
 * Hermes expose it); falls back to a time+entropy string. The numeric collapse
 * happens inside Rng (FNV-1a hash) — we persist the STRING seed in the store so
 * the save envelope's `rngSeed: z.string()` field round-trips.
 */
function newSeed(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `seed-${Date.now()}-${Math.floor(Math.random() * 0xffffffff).toString(16)}`;
}

/**
 * createCareer — materializes the in-funnel draft into a committed Player record
 * (CAR-01) and routes to the Hub.
 *
 * Steps: read/generate the persistent string seed → build a fresh Rng → call the
 * deterministic generatePlayer with the 4 draft picks + validated name → write
 * the Player + initial world/currentDate → snapshot the Rng (INFRA-02 resume
 * contract, so resume is deterministic from t0) → clear the draft → flush MMKV
 * (D-13) → reset the stack to HubStub.
 *
 * Boundary: this file imports stores/domain/content/platform only — never
 * `src/ui/*`. Navigation goes through the platform navigationRef.
 */
export function createCareer({ rawName }: CreateCareerPayload): void {
  const store = useCareerStore.getState();
  const { playerDraft } = store;

  // Guard: the Confirm screen disables Start career until all four are set, but
  // the command stays defensive (Rule 2 — never commit a malformed Player).
  const { countryId, positionId, specialty, clubId } = playerDraft;
  if (!countryId || !positionId || !specialty || !clubId) {
    return;
  }

  // Persistent string seed — reuse an existing one (resume) or mint a new one.
  const seed = store.rngSeed ?? newSeed();
  const rng = new Rng(seed);

  const player = generatePlayer({
    seed,
    position: positionId as Position,
    specialty: specialty as Specialty,
    countryId,
    clubId,
    rawName,
    rng,
  });

  // Initial world — a SEED-shape v2 world: the player's chosen league registered
  // with its club roster but EMPTY squads. toLiveWorld detects the unpopulated
  // squads and expands the full 6-league world (+ ROW) via createWorld(rng) at
  // first matchday, then inserts the user-player. (02-01 multi-league seed.)
  const seedLeagueId = 'NL1';
  const league = loadLeague(`league.${seedLeagueId}`);
  const world: WorldStateV2T = {
    leagues: {
      [seedLeagueId]: {
        leagueId: seedLeagueId,
        clubs: league.clubs.map((c) => c.id),
        squads: {},
        calendar: { season: 1, week: 1, fixtures: [] },
        table: { rows: [] },
      },
    },
    row: { clubs: [] },
    competitions: {},
    namedStars: [],
    clubOveralls: {},
    seasonAwards: [],
    matchHistory: [],
  };

  store.commitCareer({
    seed,
    player,
    world,
    rngState: rng.snapshot(),
  });

  // 04-09 (CR-01 / WR-03) — assign the first FREE slot BEFORE the first durable
  // write so a new career never clobbers an existing slot-0 career. setActiveSlot
  // both repoints the durable writer (so persistCareerNow lands in the new slot)
  // and keys refreshActiveSlotCard to the new slot's index card.
  setActiveSlot(firstFreeSlot());

  // INFRA-01 — durable write through the validated/checksummed SaveEnvelope (the
  // ONE source of truth). Fire-and-forget: persistCareerNow rotates the backup
  // (D-14) then writes; navigation does not need to await durability (the write
  // completes well within the first frame). The committed Player survives an
  // immediate force-quit because the flush is synchronous up to the awaited write.
  void persistCareerNow();

  resetTo('Hub');
}
