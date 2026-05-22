import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Glyph, type GlyphDescriptor } from '@/ui/primitives/Glyph';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import type { ShootoutKickState } from '@/domain/match/liveBeat';
import type { BracketTieV2T } from '@/persistence/schema';

/**
 * 05-03 (D-14 / UI-SPEC Surface 6) — the running kick-by-kick shootout tally. A row
 * of per-kick chips (Scored accent / Saved-Missed destructive / pending textMuted) +
 * the aggregate score as the screen's single `display`. ONE composite running-state
 * accessibilityLabel (never a fragment per chip).
 */

const SCORED_GLYPH: GlyphDescriptor = { family: 'Ionicons', name: 'checkmark-circle' };
const MISSED_GLYPH: GlyphDescriptor = { family: 'Ionicons', name: 'close-circle' };
const PENDING_GLYPH: GlyphDescriptor = { family: 'Ionicons', name: 'ellipse-outline' };

export interface ShootoutTallyProps {
  tie: BracketTieV2T;
  /** The kicks revealed so far (in order). */
  kicks: ShootoutKickState[];
  /** The current running score to display (after the latest revealed kick). */
  homeScore: number;
  awayScore: number;
}

export function ShootoutTally({ tie, kicks, homeScore, awayScore }: ShootoutTallyProps) {
  const { t } = useTranslation(['live']);
  const { colors } = useTheme();

  const home = displayName(tie.homeId);
  const away = displayName(tie.awayId);

  const a11yLabel = t('live:shootout.a11yTally', {
    home,
    homeScore,
    away,
    awayScore,
  });

  return (
    <Card style={styles.card}>
      <View accessible accessibilityLabel={a11yLabel} style={styles.inner}>
        <Text variant="label" color="textMuted">
          {t('live:shootout.title')}
        </Text>
        <Text variant="display" tabular>
          {t('live:shootout.kickTally', { home, homeScore, away, awayScore })}
        </Text>
        <View style={styles.chips}>
          {kicks.map((k) => {
            const tint =
              k.outcome === 'scored'
                ? colors.accent
                : k.outcome === undefined
                  ? colors.textMuted
                  : colors.destructive;
            const icon =
              k.outcome === 'scored' ? SCORED_GLYPH : k.outcome === undefined ? PENDING_GLYPH : MISSED_GLYPH;
            return <Glyph key={k.index} icon={icon} size={16} color={tint} />;
          })}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  inner: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'center',
  },
});
