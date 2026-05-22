import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { FlashList } from '@shopify/flash-list';
import { Screen } from '@/ui/primitives/Screen';
import { resetTo, navigateTo } from '@/platform/navigationRef';
import { useTheme } from '@/ui/theme/ThemeContext';
import { LiveHeader } from './LiveHeader';
import { BeatRow } from './BeatRow';
import { SkipControl } from './SkipControl';
import { KeyMomentsRecap } from './KeyMomentsRecap';
import type { LiveBeat, LiveTimeline } from '@/domain/match/liveBeat';

/**
 * 05-01 (CD-04 / D-06 / D-07 / UI-SPEC Surface 1) — the dedicated full-screen live
 * route. Reads the STATIC timeline route param (built in watchLive from
 * rng.liveMatch — render NEVER samples RNG). Composition: pinned LiveHeader (top) +
 * a FlashList of BeatRow (auto-paced, newest at the bottom) + pinned SkipControl
 * (bottom, always visible).
 *
 * Auto-pacing (D-06): a timer in the screen CONTROLLER (NOT per-frame render work)
 * reveals beats one at a time — base dwell scaled by big/standard tier, and
 * screen-reader-aware (Pitfall 3): when a screen reader is active, beats advance on
 * a longer dwell so each announcement completes before the next plays.
 *
 * D-07 (05-02): both the watch-to-end path AND the Skip path converge on the
 * KeyMomentsRecap surface (NOT a hard cut). Watching to the final beat transitions
 * into the recap; Skip reveals all beats and transitions into the recap immediately.
 * The recap's "Continue" is the single consequence-application + return point — and
 * because watchLive already persisted the outcome at mount, both paths apply
 * identical consequences (the same recap state, the same return).
 */

type LiveMatchParams = { LiveMatch: { timeline: LiveTimeline } };

/** Base auto-pace dwell per tier (D-06 — length-scaled, screen-reader-extended). */
const DWELL_STANDARD_MS = 2200;
const DWELL_BIG_MS = 3000;
const DWELL_SCREEN_READER_BONUS_MS = 1500;

function dwellFor(beat: LiveBeat, screenReader: boolean): number {
  const base = beat.tier === 'big' ? DWELL_BIG_MS : DWELL_STANDARD_MS;
  return base + (screenReader ? DWELL_SCREEN_READER_BONUS_MS : 0);
}

export function LiveMatchScreen() {
  const route = useRoute<RouteProp<LiveMatchParams, 'LiveMatch'>>();
  const timeline = route.params?.timeline;
  const { colors } = useTheme();

  // Stable reference so the auto-pace effects don't re-run every render (the
  // timeline is a static route param — its beats never change after mount).
  // 05-03: open play plays only the NON-shootout beats; if the tie is a drawn KO
  // with an appended shootout, the dedicated LiveShootout micro-mode takes over
  // (slower pacing, the player's penalty input). The shootout beats live on the
  // timeline but are NOT played here.
  const beats = useMemo(
    () =>
      (timeline?.beats ?? []).filter((b) => b.kind !== 'shootout-kick' && b.kind !== 'player-penalty'),
    [timeline],
  );
  const hasShootout = !!(timeline?.drawnKO && timeline.shootout);
  // The count of beats revealed so far (1 = only the first). The newest revealed
  // beat is `revealed - 1`; only IT animates in.
  const [revealed, setRevealed] = useState(1);
  const [screenReader, setScreenReader] = useState(false);
  // D-07 — once true, the recap surface mounts (both watch-to-end + Skip converge).
  const [showRecap, setShowRecap] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (mounted) setScreenReader(on);
    });
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', (on) =>
      setScreenReader(on),
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  // Auto-pace: schedule the next reveal after the current beat's dwell. The timer
  // lives in the controller (a single setTimeout per step), never per-frame work.
  useEffect(() => {
    if (beats.length === 0) return;
    if (revealed >= beats.length) return;
    const current = beats[revealed - 1];
    const ms = dwellFor(current, screenReader);
    const id = setTimeout(() => setRevealed((r) => Math.min(beats.length, r + 1)), ms);
    return () => clearTimeout(id);
  }, [revealed, beats, screenReader]);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    // Consequences are already applied + persisted by watchLive; return to the feed.
    resetTo('Hub');
  }, []);

  // 05-03 — when open play ends on a drawn KO, hand off to the dedicated shootout
  // micro-mode (D-14) instead of the recap. Otherwise converge on the recap (D-07).
  const proceed = useCallback(() => {
    if (doneRef.current) return;
    if (hasShootout && timeline) {
      doneRef.current = true;
      navigateTo('LiveShootout', { timeline });
      return;
    }
    setShowRecap(true);
  }, [hasShootout, timeline]);

  // When the last beat is revealed, allow a short settle then transition (D-07 —
  // watch-to-end converges on the SAME recap the Skip path reaches; a drawn KO
  // instead hands off to the shootout).
  useEffect(() => {
    if (beats.length === 0) {
      // Defensive: a timeline with no open-play beats should never block the player.
      // A drawn KO still routes to the shootout; otherwise the result is safe.
      proceed();
      return;
    }
    if (revealed >= beats.length) {
      const id = setTimeout(() => proceed(), dwellFor(beats[beats.length - 1], screenReader));
      return () => clearTimeout(id);
    }
  }, [revealed, beats, screenReader, proceed]);

  // Skip (D-07): reveal all remaining beats at once (jumps to the final whistle),
  // then transition. NOT a hard cut — consequences are identical to watching.
  const onSkip = useCallback(() => {
    if (beats.length > 0) setRevealed(beats.length);
    proceed();
  }, [beats, proceed]);

  if (!timeline) {
    // No timeline param — fall through to the feed (the outcome is already safe).
    finish();
    return <Screen>{null}</Screen>;
  }

  // D-07 — both watch-to-end and Skip converge here. The recap's Continue applies
  // consequences (already persisted) and returns to the Carrera feed.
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

  const visibleBeats = beats.slice(0, revealed);
  // The current minute drives the header clock (the latest revealed beat's minute).
  const minute = visibleBeats.length > 0 ? visibleBeats[visibleBeats.length - 1].minute : 0;
  const newestId = visibleBeats.length > 0 ? visibleBeats[visibleBeats.length - 1].id : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.bgInk }]}>
      <LiveHeader
        tie={timeline.tie}
        competitionKey={timeline.competitionKey}
        round={timeline.round}
        minute={minute}
        rating={timeline.line.rating}
      />
      <View style={styles.body}>
        <FlashList
          data={visibleBeats}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <BeatRow beat={item} animateIn={item.id === newestId} />}
          contentContainerStyle={styles.listContent}
        />
      </View>
      <SkipControl onSkip={onSkip} />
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
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
});
