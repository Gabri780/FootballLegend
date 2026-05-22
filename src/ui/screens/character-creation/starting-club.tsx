import { useMemo } from 'react';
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

/**
 * Funnel step 4 — Starting Club (UI-SPEC Surface #5). Lists all 18 Eredivisie
 * clubs (D-03: pick any club, no auto-assign-by-tier) from loadLeague, each row
 * showing displayName(id) + a tier pill. Tap → setDraftClub; Continue → Confirm.
 */
export function StartingClubScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const selected = useCareerStore((s) => s.playerDraft.clubId);
  const setDraftClub = useCareerStore((s) => s.setDraftClub);

  const clubs = useMemo(() => {
    const league = loadLeague('league.NL1');
    return [...league.clubs].sort((a, b) =>
      displayName(a.id).localeCompare(displayName(b.id)),
    );
  }, []);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={{ family: 'Ionicons', name: 'arrow-back' }}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <Text variant="heading">{t('ui:characterCreation.startingClub.heading')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:characterCreation.startingClub.body')}
      </Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {clubs.map((club) => {
          const name = displayName(club.id);
          return (
            <ListRow
              key={club.id}
              icon={{ family: 'Ionicons', name: 'shield-outline' }}
              selected={selected === club.id}
              accessibilityLabel={name}
              onPress={() => setDraftClub(club.id)}
            >
              <Text variant="body">{name}</Text>
              <Pill label={t('ui:characterCreation.startingClub.tier', { tier: club.tier })} />
            </ListRow>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('common:cta.continue')}
          variant="accent"
          disabled={selected == null}
          onPress={() => nav.navigate('Confirm' as never)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  list: {
    flex: 1,
    marginTop: spacing.lg,
  },
  listContent: {
    paddingBottom: spacing.lg,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
