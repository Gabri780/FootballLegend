import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { Bar } from '@/ui/primitives/Bar';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';

/**
 * 03-06 (UI-SPEC Surface 2 — Relationships). The partner profile renders the 5
 * VISIBLE attributes only (affection / fame / spend Bars + personality + wants-
 * children Pills). The 2 HIDDEN attributes (jealousy, loyalty) are NEVER read or
 * rendered here (D-12 / threat T-03-17) — the render path never touches them.
 * Composes ONLY Card / Bar / Pill / Text. All strings via t() (INFRA-03).
 */
export function RelationshipsView() {
  const { t } = useTranslation(['ui']);
  const life = useCareerStore((s) => s.life);
  const partner = life?.relationships.partner ?? null;

  return (
    <Screen>
      <Text variant="heading">{t('ui:life.relationships.title')}</Text>

      {partner ? (
        <Card elevated style={styles.card}>
          <View style={styles.headerRow}>
            <Text variant="heading">{partner.rawName}</Text>
            <Pill label={t(`ui:life.relationships.personalityValue.${partner.personality}`)} />
          </View>
          <Bar
            value={partner.affection}
            max={100}
            label={t('ui:life.relationships.affection')}
          />
          <Bar value={partner.fame} max={100} label={t('ui:life.relationships.fame')} />
          <Bar value={partner.spend} max={100} label={t('ui:life.relationships.spend')} />
          <View style={styles.tagRow}>
            <Pill
              label={`${t('ui:life.relationships.wantsChildren')}: ${
                partner.wantsChildren
                  ? t('ui:life.relationships.yes')
                  : t('ui:life.relationships.no')
              }`}
            />
          </View>
        </Card>
      ) : (
        <Card style={styles.card}>
          <Text variant="heading">{t('ui:life.relationships.empty.heading')}</Text>
          <Text variant="body" color="textMuted" style={styles.body}>
            {t('ui:life.relationships.empty.body')}
          </Text>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.md },
  body: { marginTop: spacing.xs },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  tagRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
});
