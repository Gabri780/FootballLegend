import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { IconButton } from '@/ui/primitives/IconButton';
import { Card } from '@/ui/primitives/Card';
import { Bar } from '@/ui/primitives/Bar';
import { ListRow } from '@/ui/primitives/ListRow';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import type { Face } from '@/domain/attributes/schema';

const FACE_KEYS: Face[] = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];
const FACE_LABEL_KEY: Record<Face, string> = {
  pace: 'pac',
  shooting: 'sho',
  passing: 'pas',
  dribbling: 'dri',
  defending: 'def',
  physical: 'phy',
};

/**
 * Player card detail (UI-SPEC Surface #8) — read-only. Display OVR badge in an
 * accent Card, then the 6 face Bars; each face is a tappable ListRow that pushes
 * the SubStats screen (a navigation push, NOT a modal — D-05).
 */
export function PlayerCardScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const player = useCareerStore((s) => s.player);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={{ family: 'Ionicons', name: 'arrow-back' }}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <Text variant="heading">{t('ui:career.playerCard.title')}</Text>

      {player ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card accent elevated style={styles.ovrCard}>
            <Text variant="label" color="textMuted">
              {t('ui:career.playerCard.ovrLabel')}
            </Text>
            <Text variant="display" tabular>
              {String(player.ovr)}
            </Text>
          </Card>

          {FACE_KEYS.map((face) => (
            <View key={face} style={styles.faceBlock}>
              <Bar
                value={player.attributes[face]}
                label={t(`ui:career.playerCard.faceLabels.${FACE_LABEL_KEY[face]}`)}
              />
              <ListRow
                icon={{ family: 'Ionicons', name: 'chevron-forward' }}
                accessibilityLabel={t(`ui:career.playerCard.faceNames.${face}`)}
                onPress={() =>
                  (nav.navigate as (n: string, p?: object) => void)('SubStats', { face })
                }
              >
                <Text variant="body">{t(`ui:career.playerCard.faceNames.${face}`)}</Text>
                <Pill label={String(player.attributes[face])} />
              </ListRow>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  scroll: {
    paddingBottom: spacing.lg,
  },
  ovrCard: {
    marginVertical: spacing.md,
    alignItems: 'center',
  },
  faceBlock: {
    marginBottom: spacing.sm,
  },
});
