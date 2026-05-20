import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { colors, spacing } from '@/ui/theme/tokens';
import { countryIds, displayName } from '@/content/contentProvider';
import { useCareerStore } from '@/stores/careerStore';

/**
 * Funnel step 1 — Origin (UI-SPEC Surface #2). Lists every country in the
 * active name dictionary; tap writes to careerStore.playerDraft.countryId
 * (debounce-persisted to MMKV). The selected row carries a 4px accent left
 * border (UI-SPEC L94). Continue is a no-op in the skeleton — 01-03b wires the
 * push to Position. Every visible string resolves via t() or displayName().
 */
export function OriginScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const selected = useCareerStore((s) => s.playerDraft.countryId);
  const setDraftCountry = useCareerStore((s) => s.setDraftCountry);
  const ids = countryIds();

  return (
    <Screen>
      <Text variant="heading">{t('ui:characterCreation.origin.heading')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:characterCreation.origin.body')}
      </Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {ids.map((id) => {
          const isSelected = selected === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              onPress={() => setDraftCountry(id)}
              style={[styles.row, isSelected ? styles.rowSelected : null]}
            >
              <Globe size={20} strokeWidth={1.75} color={colors.textMuted} />
              <Text variant="body" style={styles.rowLabel}>
                {displayName(id)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t('common:cta.continue')} onPress={() => {}} variant="accent" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    marginTop: spacing.lg,
  },
  listContent: {
    paddingBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
  },
  rowSelected: {
    borderLeftColor: colors.accent,
    backgroundColor: colors.surfaceElevated,
  },
  rowLabel: {
    marginLeft: spacing.sm,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
