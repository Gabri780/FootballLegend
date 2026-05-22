import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { FlashList } from '@shopify/flash-list';
import { resetTo } from '@/platform/navigationRef';
import { useTheme } from '@/ui/theme/ThemeContext';
import { spacing } from '@/ui/theme/tokens';
import { LiveHeader } from './LiveHeader';
import { BeatRow } from './BeatRow';
import { ShootoutTally } from './ShootoutTally';
import { PenaltyChooser } from './PenaltyChooser';
import { KeyMomentsRecap } from './KeyMomentsRecap';
import { resolveShootout } from '@/domain/match/shootout';
import { buildShootoutBeats } from '@/domain/match/liveTimeline';
import { validatePenaltyChoice, type PenaltyCorner, type PenaltyPower } from '@/domain/match/penalty';
import type { LiveBeat, LiveTimeline, ShootoutKickState } from '@/domain/match/liveBeat';

/**
 * 05-03 (D-14 / D-15 / D-16 / UI-SPEC Surface 6) — the dedicated penalty-shootout
 * micro-mode. A SLOWER-paced kick-by-kick reveal than open play: a pinned
 * `ShootoutTally` (under the `LiveHeader`) + per-kick big-moment beats revealed one
 * at a time. NPC kicks auto-reveal; when the player's slot comes up the
 * `PenaltyChooser` mounts (the SOLE in-match input, CD-06) and GATES the next reveal
 * until the player takes the kick. Everywhere else the player is a spectator (D-11).
 *
 * CR-01: the player's penalty choice DECIDES the kick. The timeline pre-resolves the
 * shootout with a representative default ONLY so the pre-input NPC kicks can reveal;
 * when the player records their `{corner, power}` the screen RE-RESOLVES the shootout
 * deterministically from the carried seed + the real choice (NPC kicks stay
 * byte-identical because they draw from an isolated sub-stream — see shootout.ts) and
 * swaps in the re-resolved beats. The player's actual choice therefore drives the
 * make/miss, the running tally, and the winner (D-16). Given the same seed + choice
 * the re-resolution is reproducible (replay).
 */

type ShootoutParams = { LiveShootout: { timeline: LiveTimeline } };

/** Slower per-kick dwell than open play (D-14). */
const DWELL_KICK_MS = 3400;
const DWELL_SCREEN_READER_BONUS_MS = 1600;

/** The shootout segment of the timeline (kicks appended after the final whistle). */
function shootoutBeats(beats: LiveBeat[]): LiveBeat[] {
  return beats.filter((b) => b.kind === 'shootout-kick' || b.kind === 'player-penalty');
}

export function ShootoutScreen() {
  const route = useRoute<RouteProp<ShootoutParams, 'LiveShootout'>>();
  const timeline = route.params?.timeline;
  const { colors } = useTheme();

  // The pre-resolved shootout beats from the timeline (default-choice resolution —
  // valid for the pre-input NPC reveal). CR-01: once the player records their choice,
  // `resolvedBeats` is replaced by the re-resolution from the carried seed + choice.
  const preResolved = useMemo(() => (timeline ? shootoutBeats(timeline.beats) : []), [timeline]);
  const [resolvedBeats, setResolvedBeats] = useState<LiveBeat[]>(preResolved);
  const kicks = resolvedBeats;
  const [revealed, setRevealed] = useState(1);
  const [screenReader, setScreenReader] = useState(false);
  const [pendingTaken, setPendingTaken] = useState(false);
  const [showRecap, setShowRecap] = useState(false);
  const doneRef = useRef(false);

  // CR-01 — re-resolve the shootout with the player's actual recorded choice. The
  // carried seed makes the NPC kicks byte-identical to the pre-resolved reveal; the
  // player's chosen corner/power decides their own kick (and everything downstream of
  // it). Falls back to just unblocking the reveal if no shootout context is carried.
  const onTake = useCallback(
    (choice: { corner: PenaltyCorner; power: PenaltyPower }) => {
      const so = timeline?.shootout;
      if (so) {
        // (V5 / T-05-07) Validate the choice at the trust boundary before it reaches
        // the resolution math — a tampered enum is rejected here, not deep inside.
        const validated = validatePenaltyChoice(choice);
        const resolution = resolveShootout({ ...so.context, playerChoice: validated }, so.seed);
        // The player's club id (carried as the beat copyVar) is the player's side.
        const teamId = so.context.playerSide === 'home' ? timeline.tie.homeId : timeline.tie.awayId;
        const rebuilt = buildShootoutBeats(
          resolution,
          teamId,
          so.context.takerStats,
          so.context.keeperRating,
          so.seed,
        );
        setResolvedBeats(shootoutBeats(rebuilt));
      }
      setPendingTaken(true);
    },
    [timeline],
  );

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (mounted) setScreenReader(on);
    });
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', (on) => setScreenReader(on));
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const current = kicks[revealed - 1];
  // The reveal is BLOCKED on the player's own kick until they take it (CD-06 gate).
  const awaitingInput = current?.kind === 'player-penalty' && !pendingTaken;

  // Auto-pace the NPC kicks (and the resolved player kick once taken). The player's
  // own pending kick pauses the timer until "Take the kick".
  useEffect(() => {
    if (kicks.length === 0) return;
    if (revealed >= kicks.length) return;
    if (awaitingInput) return;
    const ms = DWELL_KICK_MS + (screenReader ? DWELL_SCREEN_READER_BONUS_MS : 0);
    const id = setTimeout(() => {
      setRevealed((r) => Math.min(kicks.length, r + 1));
      setPendingTaken(false);
    }, ms);
    return () => clearTimeout(id);
  }, [revealed, kicks, screenReader, awaitingInput]);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    resetTo('Hub');
  }, []);

  useEffect(() => {
    if (kicks.length === 0) {
      finish();
      return;
    }
    if (revealed >= kicks.length && !awaitingInput) {
      const ms = DWELL_KICK_MS + (screenReader ? DWELL_SCREEN_READER_BONUS_MS : 0);
      const id = setTimeout(() => setShowRecap(true), ms);
      return () => clearTimeout(id);
    }
  }, [revealed, kicks, screenReader, awaitingInput, finish]);

  if (!timeline) {
    finish();
    return <View style={[styles.root, { backgroundColor: colors.bgInk }]} />;
  }

  if (showRecap) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bgInk }]}>
        <LiveHeader
          tie={timeline.tie}
          competitionKey={timeline.competitionKey}
          round={timeline.round}
          minute={90}
          rating={timeline.line.rating}
        />
        <KeyMomentsRecap timeline={timeline} onContinue={finish} />
      </View>
    );
  }

  const visible = kicks.slice(0, revealed);
  // The latest revealed kick's running tally drives the ShootoutTally aggregate.
  const latest = visible[visible.length - 1];
  const homeScore = latest?.shootout?.homeScore ?? 0;
  const awayScore = latest?.shootout?.awayScore ?? 0;
  const tallyKicks: ShootoutKickState[] = visible
    .map((b) => b.shootout)
    .filter((s): s is ShootoutKickState => s !== undefined);
  const newestId = visible.length > 0 ? visible[visible.length - 1].id : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.bgInk }]}>
      <LiveHeader
        tie={timeline.tie}
        competitionKey={timeline.competitionKey}
        round={timeline.round}
        minute={90}
        rating={timeline.line.rating}
      />
      <ShootoutTally tie={timeline.tie} kicks={tallyKicks} homeScore={homeScore} awayScore={awayScore} />
      <View style={styles.body}>
        <FlashList
          data={visible}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <BeatRow beat={item} animateIn={item.id === newestId} />}
          contentContainerStyle={styles.listContent}
        />
      </View>
      {/* CD-06: the PenaltyChooser is the ONLY interactive surface, mounting ONLY on
          the player's own player-penalty kick. NPC kicks render nothing interactive. */}
      {awaitingInput ? (
        <View style={styles.chooserDock}>
          <PenaltyChooser onTake={onTake} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  chooserDock: {
    padding: spacing.md,
  },
});
