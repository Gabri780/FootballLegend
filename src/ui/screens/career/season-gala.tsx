import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing, colors } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import { dismissEos } from '@/stores/commands/advanceMatchday';

/**
 * 02-04 (WORLD-04 / D-27/D-28/D-30) — the end-of-season GALA card. Lists the four
 * award winners (Ballon d'Or / league MVPs / Golden Boot / national ranking), the
 * per-league domestic-cup champions (D-13 palmarès), highlights when the player
 * (or a close rival named star) wins, and shows the D-30 NPC-move headlines.
 *
 * Star + club names resolve via contentProvider (dual-name) — NEVER inlined. All
 * copy via t(). Reuses Card / Text / Button primitives. `Continue` dismisses to
 * the transfer window / contract flow (dismissEos), unchanged from EosSummary.
 */
export function SeasonGalaScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const gala = useCareerStore((s) => s.lastGala);
  const player = useCareerStore((s) => s.player);

  // Award winner IDs resolve via the content dictionary (NPC stars = star.NNN),
  // but the human player's id (player.user.<hash>) is not in the dict — fall back
  // to the player's own rawName so a player win shows their name, not the raw id.
  const resolveWinner = (id: string): string =>
    player && id === player.id ? player.rawName : displayName(id);

  // No gala computed (e.g. resumed mid-flow, or after dismiss clears lastGala) —
  // fall through to the EOS dismiss. 02-GAP: this MUST run in an effect, not in the
  // render body. dismissEos() dispatches store updates (setGala / openTransferWindow)
  // + navigation; calling it during render updates other careerStore subscribers
  // (e.g. the still-mounted EosSummary) mid-render, triggering React's
  // "Cannot update a component while rendering a different component" warning.
  useEffect(() => {
    if (!gala) dismissEos();
  }, [gala]);

  if (!gala) {
    return null;
  }

  const ballonDor = gala.awards.find((a) => a.kind === 'ballonDor');
  const goldenBoot = gala.awards.find((a) => a.kind === 'goldenBoot');
  const nationalRanking = gala.awards.find((a) => a.kind === 'nationalRanking');
  const leagueMvps = gala.awards.filter((a) => a.kind === 'leagueMvp');

  return (
    <Screen>
      <View style={styles.headline}>
        <Glyph icon={{ family: 'Ionicons', name: 'ribbon-outline' }} size={28} color={colors.accent} />
        <Text variant="heading">{t('ui:career.gala.title', { season: gala.season })}</Text>
      </View>

      {gala.playerWon ? (
        <Text variant="body" color="accent">
          {t('ui:career.gala.playerWon')}
        </Text>
      ) : null}

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {ballonDor ? (
          <Card elevated style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.gala.ballonDor')}
            </Text>
            <View style={styles.winnerRow}>
              <Glyph icon={{ family: 'Ionicons', name: 'trophy-outline' }} size={18} color={colors.accent} />
              <Text variant="body" color={ballonDor.winnerId.startsWith('player.') ? 'accent' : 'textPrimary'}>
                {resolveWinner(ballonDor.winnerId)}
              </Text>
            </View>
          </Card>
        ) : null}

        {goldenBoot ? (
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.gala.goldenBoot')}
            </Text>
            <View style={styles.row}>
              <Text variant="body" color={goldenBoot.winnerId.startsWith('player.') ? 'accent' : 'textPrimary'}>
                {resolveWinner(goldenBoot.winnerId)}
              </Text>
              <Text variant="label" tabular>
                {t('ui:career.gala.goals', { count: goldenBoot.value ?? 0 })}
              </Text>
            </View>
          </Card>
        ) : null}

        {leagueMvps.length > 0 ? (
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.gala.leagueMvps')}
            </Text>
            {leagueMvps.map((m) => (
              <View key={m.leagueId} style={styles.row}>
                <Text variant="body" color="textMuted">
                  {m.leagueId ? displayName(`league.${m.leagueId}`) : ''}
                </Text>
                <Text variant="body" color={m.winnerId.startsWith('player.') ? 'accent' : 'textPrimary'}>
                  {resolveWinner(m.winnerId)}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        {nationalRanking ? (
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.gala.nationalRanking')}
            </Text>
            <View style={styles.row}>
              <Text variant="body">{displayName(nationalRanking.winnerId)}</Text>
            </View>
          </Card>
        ) : null}

        {Object.keys(gala.domesticCupChampions).length > 0 ? (
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.gala.domesticCups')}
            </Text>
            {Object.entries(gala.domesticCupChampions).map(([lid, championId]) => (
              <View key={lid} style={styles.row}>
                <Text variant="body" color="textMuted">
                  {displayName(`league.${lid}`)}
                </Text>
                <Text variant="body">{displayName(championId)}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        {gala.headlines.length > 0 ? (
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:career.gala.headlines')}
            </Text>
            {gala.headlines.map((h) => {
              const [kind, id] = h.replace('headline.', '').split(':');
              return (
                <Text key={h} variant="body" color="textMuted">
                  {t(`ui:career.gala.headline.${kind}`, { name: resolveWinner(id) })}
                </Text>
              );
            })}
          </Card>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={t('common:cta.continueNextSeason')}
          variant="accent"
          onPress={() => dismissEos()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scroll: { flex: 1, marginTop: spacing.md },
  scrollContent: { paddingBottom: spacing.lg },
  card: { marginTop: spacing.md },
  winnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
