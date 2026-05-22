import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { ListRow } from '@/ui/primitives/ListRow';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import type { PalmaresYear, PalmaresWinner } from './worldReadModel';

/**
 * 04-07 (D-13, PERS-02) — one season's roll-of-honour Card in the Palmarés FlashList.
 * Each winner is a `ListRow` (competition `Pill` + winner name + crest glyph). EVERY
 * winner name routes through `displayName()` (INFRA-04 / Pitfall 4) — NEVER a raw
 * entity id, NEVER a real name in a public build. The Phase-2 G1 leak was a missing
 * dictionary entry falling back to the raw id; `palmaresRealNameSafety.test.ts` guards
 * that the winners here always render the dual-name output. `React.memo`'d on season
 * (a closed season's roll of honour is immutable) so it never re-renders on scroll.
 */
function PalmaresYearBlockBase({ year, isPlayer }: { year: PalmaresYear; isPlayer?: (id: string) => boolean }) {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();

  const competitionLabel = (w: PalmaresWinner): string => {
    if (w.competitionKind === 'league') {
      return w.leagueId
        ? t('ui:world.palmares.leagueOf', { league: displayName(`league.${w.leagueId}`) })
        : t('ui:world.palmares.league');
    }
    return t(`ui:world.palmares.competition.${w.competitionKind}`);
  };

  return (
    <Card elevated style={styles.card}>
      <Text variant="heading">{t('ui:world.palmares.seasonTitle', { season: year.season })}</Text>
      {year.winners.map((w) => {
        const playerWon = isPlayer?.(w.winnerId) ?? false;
        return (
          <ListRow
            key={w.key}
            onPress={() => undefined}
            accessibilityLabel={t('ui:world.palmares.winnerA11y', {
              competition: competitionLabel(w),
              winner: displayName(w.winnerId),
            })}
            icon={{ family: 'Ionicons', name: 'trophy-outline' }}
            iconColor={colors.accent}
          >
            <Pill label={competitionLabel(w)} />
            <Text variant="body" color={playerWon ? 'accent' : 'textPrimary'} numberOfLines={1}>
              {displayName(w.winnerId)}
            </Text>
          </ListRow>
        );
      })}
    </Card>
  );
}

/** Standalone crest glyph row helper (kept for parity with the gala winner rows). */
export function WinnerGlyph({ color }: { color: string }) {
  return <Glyph icon={{ family: 'Ionicons', name: 'shield-outline' }} size={18} color={color} />;
}

export const PalmaresYearBlock = memo(
  PalmaresYearBlockBase,
  (prev, next) => prev.year.season === next.year.season && prev.year.winners.length === next.year.winners.length,
);

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
});
