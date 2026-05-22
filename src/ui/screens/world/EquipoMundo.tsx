import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { ListRow } from '@/ui/primitives/ListRow';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { LigaView } from './LigaView';
import { CopasView } from './CopasView';
import { SeleccionView } from './SeleccionView';

type Segment = 'liga' | 'copas' | 'seleccion';
const SEGMENTS: Segment[] = ['liga', 'copas', 'seleccion'];

/**
 * 04-07 (D-05 / CD-06, UI-01) — the Equipo-Mundo tab home (the MundoStack root,
 * replacing the 04-04 HubScreen placeholder). A 3-segment `Pill`-style selector
 * switches between Liga / Copas / Selección WITHOUT adding bottom tabs (keeps the
 * 5-tab bar). A "Roll of honour" `ListRow` routes to the forward-filling Palmarés
 * view (D-13). All strings via `t()`; the selector + Palmarés row carry a11y labels.
 */
export function EquipoMundo() {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const nav = useNavigation();
  const [segment, setSegment] = useState<Segment>('liga');

  return (
    <Screen>
      <Text variant="heading">{t('ui:world.title')}</Text>

      <View
        style={styles.selector}
        accessibilityRole="tablist"
        accessibilityLabel={t('ui:world.selectorA11y')}
      >
        {SEGMENTS.map((seg) => {
          const active = seg === segment;
          return (
            <Pressable
              key={seg}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t(`ui:world.segment.${seg}A11y`)}
              onPress={() => setSegment(seg)}
              style={[
                styles.segment,
                { backgroundColor: active ? colors.accent : colors.surfaceElevated },
              ]}
            >
              <Text variant="label" color={active ? 'textPrimary' : 'textMuted'}>
                {t(`ui:world.segment.${seg}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ListRow
        onPress={() => (nav.navigate as (n: string) => void)('Palmares')}
        accessibilityLabel={t('ui:world.palmaresEntryA11y')}
        icon={{ family: 'Ionicons', name: 'ribbon-outline' }}
      >
        <Text variant="body">{t('ui:world.palmaresEntry')}</Text>
      </ListRow>

      <View style={styles.body}>
        {segment === 'liga' ? <LigaView /> : segment === 'copas' ? <CopasView /> : <SeleccionView />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  selector: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginVertical: spacing.sm,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, marginTop: spacing.sm },
});
