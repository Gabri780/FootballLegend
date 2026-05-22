import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { IconButton } from '@/ui/primitives/IconButton';
import { ListRow } from '@/ui/primitives/ListRow';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { loadLeague } from '@/content/leagueProvider';
import { displayName } from '@/content/contentProvider';
import { SIX_LEAGUE_IDS } from '@/domain/world/leagues';

/**
 * Funnel step — League → Club (D-39/D-40). A two-level drill-down: the 6 modeled
 * leagues, then that league's clubs. The player's origin country PRE-SELECTS the
 * suggested league (highlighted) but every league + every club is selectable
 * (D-40). Defaulting to the suggestion keeps the sub-2-minute target.
 *
 * Replaces the Phase-1 single-league StartingClub step. Tap a league → its clubs;
 * tap a club → setDraftClub; Continue → Confirm.
 */
export function LeagueClubScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const countryId = useCareerStore((s) => s.playerDraft.countryId);
  const selectedClub = useCareerStore((s) => s.playerDraft.clubId);
  const setDraftClub = useCareerStore((s) => s.setDraftClub);

  // The origin-suggested league: the modeled league whose country matches the
  // player's origin, defaulting to NL1 when there is no match (D-39).
  const suggestedLeagueId = useMemo(() => {
    for (const id of SIX_LEAGUE_IDS) {
      const meta = loadLeague(`league.${id}`);
      if (meta.country === countryId) return id;
    }
    return 'NL1';
  }, [countryId]);

  const [openLeagueId, setOpenLeagueId] = useState<string>(suggestedLeagueId);

  const leagues = useMemo(
    () => SIX_LEAGUE_IDS.map((id) => ({ id, meta: loadLeague(`league.${id}`) })),
    [],
  );

  const clubs = useMemo(() => {
    const meta = loadLeague(`league.${openLeagueId}`);
    return [...meta.clubs].sort((a, b) => displayName(a.id).localeCompare(displayName(b.id)));
  }, [openLeagueId]);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={{ family: 'Ionicons', name: 'arrow-back' }}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>

      <Text variant="heading">{t('ui:characterCreation.leagueSelect.leagueHeading')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:characterCreation.leagueSelect.leagueBody')}
      </Text>

      <View style={styles.leagueRow}>
        {leagues.map(({ id }) => (
          <ListRow
            key={id}
            icon={{ family: 'Ionicons', name: 'trophy-outline' }}
            selected={openLeagueId === id}
            accessibilityLabel={displayName(`league.${id}`)}
            onPress={() => setOpenLeagueId(id)}
          >
            <Text variant="body">{displayName(`league.${id}`)}</Text>
            {id === suggestedLeagueId ? (
              <Pill label={t('ui:characterCreation.leagueSelect.suggested')} />
            ) : null}
          </ListRow>
        ))}
      </View>

      <Text variant="label" color="textMuted">
        {t('ui:characterCreation.leagueSelect.clubHeading', {
          league: displayName(`league.${openLeagueId}`),
        })}
      </Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {clubs.map((club) => {
          const name = displayName(club.id);
          return (
            <ListRow
              key={club.id}
              icon={{ family: 'Ionicons', name: 'shield-outline' }}
              selected={selectedClub === club.id}
              accessibilityLabel={name}
              onPress={() => setDraftClub(club.id)}
            >
              <Text variant="body">{name}</Text>
              <Pill label={t('ui:characterCreation.leagueSelect.tier', { tier: club.tier })} />
            </ListRow>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={t('common:cta.continue')}
          variant="accent"
          disabled={selectedClub == null}
          onPress={() => nav.navigate('Confirm' as never)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', marginBottom: spacing.sm },
  leagueRow: { marginVertical: spacing.md },
  list: { flex: 1, marginTop: spacing.sm },
  listContent: { paddingBottom: spacing.lg },
  footer: { paddingVertical: spacing.md },
});
