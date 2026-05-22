import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

interface SeasonGroupHeaderProps {
  season: number;
}

/**
 * 04-06 (D-14/D-16, PERS-02) — the sticky per-season header that leads each season
 * group in the unified history timeline. Renders the season label as a `label`-
 * variant tabular Text on an opaque elevated band so it reads cleanly while pinned
 * over the scrolling rows below (FlashList `stickyHeaderIndices`). Memoized — a
 * header re-renders only when its `season` changes, never on scroll/recycle. No
 * scroll-driven animation (UI-SPEC motion budget — the most perf-critical screen).
 */
function SeasonGroupHeaderBase({ season }: SeasonGroupHeaderProps) {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  return (
    <View
      style={[styles.header, { backgroundColor: colors.surfaceElevated }]}
      accessibilityRole="header"
    >
      <Text variant="label" tabular color="textMuted">
        {t('ui:history.seasonLabel', { season })}
      </Text>
    </View>
  );
}

export const SeasonGroupHeader = memo(
  SeasonGroupHeaderBase,
  (prev, next) => prev.season === next.season,
);

const styles = StyleSheet.create({
  header: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
});
