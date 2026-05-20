import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { IconButton } from '@/ui/primitives/IconButton';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { colors, spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { SPECIALTY_BOOSTS, type Specialty } from '@/domain/creation/specialty';

const SPECIALTIES = Object.keys(SPECIALTY_BOOSTS) as Specialty[];

/**
 * Funnel step 3 — Specialty (UI-SPEC Surface #4). 5 specialties as cards, each
 * previewing the 3 boosted sub-stats (from SPECIALTY_BOOSTS) as pills. Tap a
 * card → setDraftSpecialty; Continue → StartingClub.
 */
export function AttributesScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const selected = useCareerStore((s) => s.playerDraft.specialty);
  const setDraftSpecialty = useCareerStore((s) => s.setDraftSpecialty);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={ArrowLeft}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <Text variant="heading">{t('ui:characterCreation.specialty.heading')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:characterCreation.specialty.body')}
      </Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {SPECIALTIES.map((sp) => {
          const isSelected = selected === sp;
          const label = t(`ui:characterCreation.specialty.${sp.toLowerCase()}`);
          const boostKeys = Object.keys(SPECIALTY_BOOSTS[sp]);
          return (
            <Pressable
              key={sp}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setDraftSpecialty(sp)}
              style={styles.cardWrap}
            >
              <Card elevated={isSelected} accent={isSelected}>
                <Text variant="label" color={isSelected ? 'accent' : 'textPrimary'}>
                  {label}
                </Text>
                <View style={styles.pills}>
                  {boostKeys.map((key) => (
                    <Pill
                      key={key}
                      label={t(`ui:characterCreation.subStats.${key}`)}
                      color={colors.accent}
                    />
                  ))}
                </View>
              </Card>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('common:cta.continue')}
          variant="accent"
          disabled={selected == null}
          onPress={() => nav.navigate('StartingClub' as never)}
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
  cardWrap: {
    marginBottom: spacing.md,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
