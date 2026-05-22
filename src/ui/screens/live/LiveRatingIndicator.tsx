import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '@/ui/primitives/Text';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

/**
 * 05-02 (D-09 / UI-SPEC Surface 4 / flag 4 + flag 8) — the live player rating.
 *
 * A 0–10 value (`label`, tabular, one decimal) + a band-colored dot. The band reuses
 * the `PersistentHeader` `repColor` logic REMAPPED to a 0–10 scale (≥8 legend / ≥7
 * high / ≥6 mid / ≥5 low / <5 muted) — reusing the existing `colors.bar.*` tokens,
 * NO new colors. On a value CHANGE it runs the EXACT PersistentHeader D-07 flash
 * (`useSharedValue` + `withTiming(1,{duration:TICK_MS/2},...)` + `useAnimatedStyle`
 * opacity, ≤400ms, UI-thread worklet) — accent on a rise, destructive on a drop,
 * guarded by a `prevRef` so an unrelated re-render never animates.
 *
 * UI-SPEC flag 8: the displayed value IS `timeline.line.rating` verbatim — there is
 * NO UI recomputation, so the header always agrees with the persisted line.
 */

/** D-07 — the rating tick stays inside the ≤400ms motion budget. */
const TICK_MS = 350;
/** Chrome values clamp at 1.5× the OS font scale (D-17) so the header never overflows. */
const MAX_FONT_SCALE = 1.5;

export interface LiveRatingIndicatorProps {
  /** The persisted player rating (0–10, one decimal). Read-only — never recomputed. */
  rating: number;
}

export function LiveRatingIndicator({ rating }: LiveRatingIndicatorProps) {
  const { colors } = useTheme();

  // D-07 — a one-shot flash driver. The shared value rests at 0 and pulses to 1
  // (then back to 0) when the rating changes. The TINT (accent on a rise /
  // destructive on a drop) is chosen by the direction of the last change.
  const flash = useSharedValue(0);
  // Per-instance prev-value ref so the flash effect diffs against the LAST seen
  // rating (never re-animating on an unrelated re-render). Seeded to the current
  // value so the very first render does not flash.
  const prevRef = useRef(rating);
  // The direction of the last change drives the tint color (a ref so the worklet's
  // animated style reads a stable value without re-creating the style each render).
  const roseRef = useRef(true);

  useEffect(() => {
    if (rating !== prevRef.current) {
      roseRef.current = rating > prevRef.current;
      flash.value = withTiming(1, { duration: TICK_MS / 2 }, () => {
        flash.value = withTiming(0, { duration: TICK_MS / 2 });
      });
    }
    prevRef.current = rating;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rating]);

  const flashStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * (1 - flash.value),
  }));

  const tint = roseRef.current ? colors.accent : colors.destructive;

  return (
    <Animated.View style={[styles.block, flashStyle]}>
      <View style={[styles.dot, { backgroundColor: ratingBand(rating, colors) }]} />
      <Text
        variant="label"
        tabular
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={{ color: tint }}
      >
        {rating.toFixed(1)}
      </Text>
    </Animated.View>
  );
}

/**
 * Map a 0–10 rating to a band color (UI-SPEC flag 4 — the PersistentHeader
 * `repColor` 0–100 banding remapped to 10). Reuses `colors.bar.*` — NO new colors.
 */
export function ratingBand(value: number, colors: ReturnType<typeof useTheme>['colors']): string {
  if (value >= 8) return colors.bar.legend;
  if (value >= 7) return colors.bar.high;
  if (value >= 6) return colors.bar.mid;
  if (value >= 5) return colors.bar.low;
  return colors.bar.muted;
}

const styles = StyleSheet.create({
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
