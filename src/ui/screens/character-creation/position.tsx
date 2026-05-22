import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { IconButton } from '@/ui/primitives/IconButton';
import { ListRow } from '@/ui/primitives/ListRow';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';

const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'] as const;

/**
 * Funnel step 2 — Position (UI-SPEC Surface #3). 10 positions as list rows;
 * tap → setDraftPosition; Continue → Attributes. Back never discards the prior
 * pick (UI-SPEC L230) — the draft slice persists.
 */
export function PositionScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const selected = useCareerStore((s) => s.playerDraft.positionId);
  const setDraftPosition = useCareerStore((s) => s.setDraftPosition);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={{ family: 'Ionicons', name: 'arrow-back' }}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <Text variant="heading">{t('ui:characterCreation.position.heading')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:characterCreation.position.body')}
      </Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {POSITIONS.map((pos) => {
          const label = t(`ui:characterCreation.position.${pos.toLowerCase()}`);
          return (
            <ListRow
              key={pos}
              icon={{ family: 'Ionicons', name: 'shirt-outline' }}
              selected={selected === pos}
              accessibilityLabel={label}
              onPress={() => setDraftPosition(pos)}
            >
              <Text variant="body">{label}</Text>
            </ListRow>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('common:cta.continue')}
          variant="accent"
          disabled={selected == null}
          onPress={() => nav.navigate('Attributes' as never)}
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
