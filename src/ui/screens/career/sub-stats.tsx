import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { IconButton } from '@/ui/primitives/IconButton';
import { ListRow } from '@/ui/primitives/ListRow';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { SUB_STATS_BY_FACE, type Face } from '@/domain/attributes/schema';

type SubStatsParams = { SubStats: { face: Face } };

/**
 * Sub-stat detail (UI-SPEC Surface #9) — receives a `face` route param and lists
 * that face's 2-6 sub-stats with their values. Names route through the 01-03a
 * `ui:characterCreation.subStats.<key>` keys (single source of truth for labels).
 */
export function SubStatsScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const route = useRoute<RouteProp<SubStatsParams, 'SubStats'>>();
  const face = route.params?.face ?? 'pace';
  const player = useCareerStore((s) => s.player);

  const keys = SUB_STATS_BY_FACE[face];
  const faceName = t(`ui:career.playerCard.faceNames.${face}`);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={ArrowLeft}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <Text variant="heading">{t('ui:career.subStats.title', { face: faceName })}</Text>

      {player ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          {keys.map((key) => {
            const label = t(`ui:characterCreation.subStats.${key}`);
            const value = player.attributes.subStats[key];
            return (
              <ListRow key={key} accessibilityLabel={label} onPress={() => undefined}>
                <Text variant="body">{label}</Text>
                <Text variant="label" tabular>
                  {String(value)}
                </Text>
              </ListRow>
            );
          })}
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
});
