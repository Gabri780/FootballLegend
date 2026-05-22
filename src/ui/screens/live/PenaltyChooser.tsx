import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Glyph, type GlyphDescriptor } from '@/ui/primitives/Glyph';
import { spacing, TOUCH_TARGET_MIN } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import {
  PENALTY_CORNERS,
  PENALTY_POWERS,
  type PenaltyCorner,
  type PenaltyPower,
} from '@/domain/match/penalty';

/**
 * 05-03 (D-16 / CD-06 / UI-SPEC Surface 6) — the SOLE in-match input of the entire
 * game. Mounts ONLY when the parent passes a `player-penalty` beat. Two BitLife
 * text+glyph controls (NO rendered goal/keeper): a 6-cell corner grid + a discrete
 * 3-step power selector. "Take the kick" is disabled until BOTH are chosen. On
 * confirm, the parent resolves the kick via `resolvePenalty` (the chooser never
 * resolves the outcome itself — it only emits the recorded choice).
 *
 * The "Your penalty" tension banner is announced when the chooser mounts (a11y) so a
 * screen-reader user knows the single input moment has arrived.
 */

/** Distinct directional glyphs per corner (top/bottom × left/centre/right). */
const CORNER_GLYPH_DIR: Record<PenaltyCorner, GlyphDescriptor> = {
  TL: { family: 'Ionicons', name: 'arrow-up-circle-outline' },
  TC: { family: 'Ionicons', name: 'arrow-up' },
  TR: { family: 'Ionicons', name: 'arrow-up-circle' },
  BL: { family: 'Ionicons', name: 'arrow-down-circle-outline' },
  BC: { family: 'Ionicons', name: 'arrow-down' },
  BR: { family: 'Ionicons', name: 'arrow-down-circle' },
};

export interface PenaltyChooserProps {
  /** Called with the recorded choice when the player confirms "Take the kick". */
  onTake: (choice: { corner: PenaltyCorner; power: PenaltyPower }) => void;
}

export function PenaltyChooser({ onTake }: PenaltyChooserProps) {
  const { t } = useTranslation(['live']);
  const { colors } = useTheme();
  const [corner, setCorner] = useState<PenaltyCorner | null>(null);
  const [power, setPower] = useState<PenaltyPower | null>(null);

  // Announce the tension banner on mount (a11y — the sole input moment has arrived).
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(t('live:shootout.yourPenaltyBanner'));
  }, [t]);

  const ready = corner !== null && power !== null;

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface }]}>
      <View accessible accessibilityLabel={t('live:shootout.yourPenaltyBanner')}>
        <Text variant="heading" color="accent">
          {t('live:shootout.yourPenaltyBanner')}
        </Text>
        <Text variant="body" color="textMuted">
          {t('live:shootout.yourPenaltyBody')}
        </Text>
      </View>

      {/* 6-cell corner grid (2 rows × 3) — each ≥44×44, accent when selected. */}
      <View style={styles.grid}>
        {PENALTY_CORNERS.map((c) => {
          const selected = corner === c;
          return (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={t(`live:shootout.cornerA11y.${c}`)}
              onPress={() => setCorner(c)}
              style={[
                styles.cell,
                {
                  borderColor: selected ? colors.accent : colors.textMuted,
                  backgroundColor: selected ? colors.surfaceElevated : 'transparent',
                },
              ]}
            >
              <Glyph
                icon={CORNER_GLYPH_DIR[c]}
                size={24}
                color={selected ? colors.accent : colors.textMuted}
              />
              <Text variant="label" color={selected ? 'accent' : 'textMuted'}>
                {t(`live:shootout.cornerLabel.${c}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 3-step power selector (discrete segments — NOT a slider). */}
      <View style={styles.powerRow}>
        {PENALTY_POWERS.map((p) => {
          const selected = power === p;
          return (
            <Pressable
              key={p}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={t(`live:shootout.powerLabel.${p}`)}
              onPress={() => setPower(p)}
              style={[
                styles.powerStep,
                {
                  borderColor: selected ? colors.accent : colors.textMuted,
                  backgroundColor: selected ? colors.surfaceElevated : 'transparent',
                },
              ]}
            >
              <Text variant="label" color={selected ? 'accent' : 'textMuted'}>
                {t(`live:shootout.powerLabel.${p}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Button
        label={t('live:shootout.take')}
        variant="accent"
        disabled={!ready}
        onPress={() => {
          if (corner !== null && power !== null) onTake({ corner, power });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 12,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  cell: {
    width: '31%',
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN + 12,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  powerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  powerStep: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
