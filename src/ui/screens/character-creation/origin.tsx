import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Globe } from 'lucide-react-native';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { ListRow } from '@/ui/primitives/ListRow';
import { colors, spacing, typography } from '@/ui/theme/tokens';
import { countryIds, displayName } from '@/content/contentProvider';
import { useCareerStore } from '@/stores/careerStore';

/**
 * Funnel step 1 — Origin (UI-SPEC Surface #2). Lists every country in the active
 * name dictionary with a search filter; tap writes to
 * careerStore.playerDraft.countryId (debounce-persisted to MMKV). The selected
 * row carries a 4px accent left border (UI-SPEC L94). Continue → Position.
 * Every visible string resolves via t() or displayName().
 */
export function OriginScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const selected = useCareerStore((s) => s.playerDraft.countryId);
  const setDraftCountry = useCareerStore((s) => s.setDraftCountry);
  const [query, setQuery] = useState('');

  const ids = useMemo(() => {
    const all = countryIds();
    const q = query.trim().toLowerCase();
    if (q.length === 0) return all;
    return all.filter((id) => displayName(id).toLowerCase().includes(q));
  }, [query]);

  return (
    <Screen>
      <Text variant="heading">{t('ui:characterCreation.origin.heading')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:characterCreation.origin.body')}
      </Text>
      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder={t('ui:characterCreation.origin.searchPlaceholder')}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={t('ui:characterCreation.origin.searchPlaceholder')}
      />
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {ids.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="label" color="textMuted">
              {t('ui:emptyState.countryPicker.heading')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('ui:emptyState.countryPicker.body')}
            </Text>
          </View>
        ) : (
          ids.map((id) => {
            const name = displayName(id);
            return (
              <ListRow
                key={id}
                icon={Globe}
                selected={selected === id}
                accessibilityLabel={name}
                onPress={() => setDraftCountry(id)}
              >
                <Text variant="body">{name}</Text>
              </ListRow>
            );
          })
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('common:cta.continue')}
          variant="accent"
          disabled={selected == null}
          onPress={() => nav.navigate('Position' as never)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: 44,
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    fontSize: typography.body.size,
    marginTop: spacing.md,
  },
  list: {
    flex: 1,
    marginTop: spacing.md,
  },
  listContent: {
    paddingBottom: spacing.lg,
  },
  empty: {
    paddingVertical: spacing.lg,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
