import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { Bar } from '@/ui/primitives/Bar';
import { Pill } from '@/ui/primitives/Pill';
import { spacing, colors } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import { matchdaysFor } from '@/domain/time/calendar';
import { advanceMatchday, goToMatchday } from '@/stores/commands/advanceMatchday';

const FACE_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
const FACE_LABEL_KEY: Record<(typeof FACE_KEYS)[number], string> = {
  pace: 'pac',
  shooting: 'sho',
  passing: 'pas',
  dribbling: 'dri',
  defending: 'def',
  physical: 'phy',
};

/** How many table rows to show around the user's club (2 above + self + 2 below). */
const TABLE_WINDOW = 2;

/**
 * Career Hub (UI-SPEC Surface #7). FIFA card preview (OVR + 6 face bars, tappable
 * to the full player card), a mini league-table snippet windowed around the user's
 * club, the matchday label, and the single primary CTA `Advance matchday` which
 * dispatches the season tick and pushes the week summary.
 */
export function HubScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const player = useCareerStore((s) => s.player);
  const world = useCareerStore((s) => s.world);
  const currentDate = useCareerStore((s) => s.currentDate);
  const lifeBadgeQueue = useCareerStore((s) => s.lifeBadgeQueue);

  if (!player) {
    return (
      <Screen>
        <Text variant="display">{t('common:app.title')}</Text>
      </Screen>
    );
  }

  const week = currentDate.week < 1 ? 1 : currentDate.week;
  const clubId = player.contract.clubId;
  // 02-01 — the table is per-league: pick the league whose clubs contain the
  // user's club (their own league's table).
  const playerLeague = world
    ? Object.values(world.leagues).find((l) => l.clubs.includes(clubId))
    : undefined;
  // Matchdays are per-league: an N-club double round-robin runs (N-1)*2 — 38 for
  // a 20-club league, 34 for 18 — so the label must follow the player's league,
  // not a hardcoded total.
  const matchdaysPerSeason = playerLeague ? matchdaysFor(playerLeague.clubs.length) : 34;
  const rows = playerLeague?.table?.rows ?? [];
  const selfIdx = rows.findIndex((r) => r.clubId === clubId);
  const windowRows =
    selfIdx >= 0
      ? rows
          .map((r, i) => ({ r, pos: i + 1 }))
          .slice(Math.max(0, selfIdx - TABLE_WINDOW), selfIdx + TABLE_WINDOW + 1)
      : [];

  const onAdvance = () => {
    const result = advanceMatchday();
    if (result) goToMatchday(result);
  };

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text variant="heading">{player.rawName}</Text>
        <Text variant="label" color="textMuted">
          {t('ui:career.seasonLabel', { season: currentDate.season })}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ui:career.viewCard')}
          onPress={() => nav.navigate('PlayerCard' as never)}
        >
          <Card elevated accent style={styles.card}>
            <View style={styles.ovrRow}>
              <View>
                <Text variant="label" color="textMuted">
                  {displayName(clubId)}
                </Text>
                <Pill label={t(`ui:characterCreation.position.${player.positionId.toLowerCase()}`)} />
              </View>
              <View style={styles.ovrBadge}>
                <Text variant="label" color="textMuted">
                  {t('ui:career.playerCard.ovrLabel')}
                </Text>
                <Text variant="display" tabular>
                  {String(player.ovr)}
                </Text>
              </View>
            </View>
            {FACE_KEYS.map((face) => (
              <Bar
                key={face}
                value={player.attributes[face]}
                label={t(`ui:career.playerCard.faceLabels.${FACE_LABEL_KEY[face]}`)}
              />
            ))}
          </Card>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ui:career.lifeEntry')}
          onPress={() => nav.navigate('Life' as never)}
        >
          <Card accent style={styles.card}>
            <View style={styles.headerRow}>
              <Text variant="heading">{t('ui:career.lifeEntry')}</Text>
              {lifeBadgeQueue.length > 0 ? (
                <Pill label={t('ui:career.lifeBadge', { count: lifeBadgeQueue.length })} />
              ) : null}
            </View>
          </Card>
        </Pressable>

        {windowRows.length > 0 ? (
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.tableTitle')}
            </Text>
            {windowRows.map(({ r, pos }) => (
              <View key={r.clubId} style={styles.tableRow}>
                <Text variant="body" color={r.clubId === clubId ? 'accent' : 'textPrimary'}>
                  {`${pos}. ${displayName(r.clubId)}`}
                </Text>
                <Text variant="label" tabular color={r.clubId === clubId ? 'accent' : 'textMuted'}>
                  {String(r.points)}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Text variant="label" color="textMuted" style={styles.matchdayLabel}>
          {t('ui:career.matchdayLabel', { week, total: matchdaysPerSeason })}
        </Text>
        <Button label={t('common:cta.advanceMatchday')} variant="accent" onPress={onAdvance} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  scroll: {
    paddingBottom: spacing.lg,
  },
  card: {
    marginTop: spacing.md,
  },
  ovrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  ovrBadge: {
    alignItems: 'flex-end',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  footer: {
    paddingVertical: spacing.md,
  },
  matchdayLabel: {
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
});
