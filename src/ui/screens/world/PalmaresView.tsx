import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { buildPalmares, type PalmaresYear } from './worldReadModel';
import { PalmaresYearBlock } from './PalmaresYearBlock';

/** The first season careers begin in (forward-fill framing, D-13). */
const START_SEASON = 1;

/**
 * 04-07 (D-13, PERS-02) — the forward-filling Palmarés / roll-of-honour. A `FlashList`
 * of `PalmaresYearBlock` Cards, one per season that has ANY recorded winner, most-
 * recent-first. The read-model (`buildPalmares`) pulls each league champion +
 * continental + Euros + World Cup from `world.competitions` and the Ballon d'Or from
 * `world.seasonAwards` — NO new game state (RESEARCH Open Question 3).
 *
 * FORWARD-FILL ONLY (D-13): the view renders whatever seasons exist; pre-2025-26
 * backfill is DEFERRED. When no/only the current season exists, it shows the
 * "The records start now." empty state — never implying missing history is a bug.
 *
 * LEGAL (Pitfall 4 / INFRA-04): every winner name in `PalmaresYearBlock` routes
 * through `displayName()`; `palmaresRealNameSafety.test.ts` + the `sweep:realnames`
 * CI gate guard against a real name or raw id ever reaching a public build.
 */
export function PalmaresView() {
  const { t } = useTranslation(['ui']);
  const world = useCareerStore((s) => s.world);
  const player = useCareerStore((s) => s.player);

  const years = useMemo<PalmaresYear[]>(() => (world ? buildPalmares(world) : []), [world]);

  const isPlayer = useMemo(() => {
    const id = player?.id;
    return id ? (candidate: string) => candidate === id : undefined;
  }, [player]);

  if (years.length === 0) {
    return (
      <Screen>
        <View style={styles.empty}>
          <Text variant="heading">{t('ui:world.palmares.empty.heading')}</Text>
          <Text variant="body" color="textMuted" style={styles.emptyBody}>
            {t('ui:world.palmares.empty.body', { startSeason: START_SEASON })}
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="heading">{t('ui:world.palmares.title')}</Text>
      <View style={styles.listWrap}>
        <FlashList
          data={years}
          keyExtractor={(item) => String(item.season)}
          renderItem={({ item }) => <PalmaresYearBlock year={item} isPlayer={isPlayer} />}
          contentContainerStyle={styles.listContent}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  listWrap: { flex: 1, marginTop: spacing.md },
  listContent: { paddingBottom: spacing.lg },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyBody: { textAlign: 'center', marginTop: spacing.sm },
});
