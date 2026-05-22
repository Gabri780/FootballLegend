import { useTranslation } from 'react-i18next';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { spacing } from '@/ui/theme/tokens';
import { displayName } from '@/content/contentProvider';
import { resetTo } from '@/platform/navigationRef';
import { watchLiveLeagueMatch, type AdvanceMatchdayResult } from '@/stores/commands/advanceMatchday';
import { WatchLiveButton } from '@/ui/screens/live/WatchLiveButton';

type MatchdayParams = { Matchday: { result: AdvanceMatchdayResult } };

/**
 * Match-day week summary (UI-SPEC Surface #10). Receives the AdvanceMatchdayResult
 * route param: a Display scoreline, the user's stat-line Card (MIN/G/A/RAT), the
 * flavor line (resolved from `result.flavorKey` — computed in advanceMatchday from
 * rng.flavor, so the UI never touches the Rng), and the `Next` CTA back to the Hub.
 */
export function MatchdayScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const route = useRoute<RouteProp<MatchdayParams, 'Matchday'>>();
  const result = route.params?.result;

  const match = result?.userMatch ?? null;
  const line = match?.playerLine ?? null;

  return (
    <Screen>
      <Text variant="label" color="textMuted">
        {t('ui:career.matchday.title', { week: result?.week ?? 1 })}
      </Text>

      {match ? (
        <View style={styles.scoreRow}>
          <Text variant="display" tabular>
            {`${displayName(match.homeId)}  ${match.homeGoals} - ${match.awayGoals}  ${displayName(match.awayId)}`}
          </Text>
        </View>
      ) : (
        <Text variant="body" color="textMuted" style={styles.section}>
          {t('ui:career.matchday.didNotFeature')}
        </Text>
      )}

      {line ? (
        <Card elevated style={styles.section}>
          <View style={styles.statRow}>
            <StatCol label={t('ui:career.matchday.statMin')} value={String(line.minutes)} />
            <StatCol label={t('ui:career.matchday.statG')} value={String(line.goals)} />
            <StatCol label={t('ui:career.matchday.statA')} value={String(line.assists)} />
            <StatCol label={t('ui:career.matchday.statRat')} value={line.rating.toFixed(1)} />
          </View>
        </Card>
      ) : null}

      {result ? (
        <Text variant="body" style={styles.flavor}>
          {t(result.flavorKey)}
        </Text>
      ) : null}

      <View style={styles.footer}>
        {/* D-02 opt-in: "Watch live" plays the player's OWN resolved league match
            live without altering the outcome. Shown only when the player featured
            (a league match); a late-KO fires live automatically (D-01). */}
        {match ? (
          <View style={styles.watchLive}>
            <WatchLiveButton onPress={() => watchLiveLeagueMatch(match)} />
          </View>
        ) : null}
        <Button label={t('common:cta.next')} variant="accent" onPress={() => resetTo('Hub')} />
      </View>
    </Screen>
  );
}

function StatCol({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCol}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <Text variant="display" tabular>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scoreRow: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
  section: {
    marginTop: spacing.lg,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statCol: {
    alignItems: 'center',
  },
  flavor: {
    marginTop: spacing.xl,
    textAlign: 'center',
  },
  footer: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingVertical: spacing.md,
  },
  watchLive: {
    marginBottom: spacing.md,
  },
});
