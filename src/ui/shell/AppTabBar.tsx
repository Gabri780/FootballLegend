import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Text } from '@/ui/primitives/Text';
import { Glyph, type GlyphDescriptor } from '@/ui/primitives/Glyph';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

/** The 5-tab content height (UI-SPEC §Spacing — 56px + the OS bottom safe-area). */
const TAB_BAR_HEIGHT = 56;
const GLYPH_SIZE = 24;
/** Chrome captions clamp at 1.5× the OS font scale so the bar never overflows (D-17, Pitfall 6). */
const MAX_FONT_SCALE = 1.5;

/**
 * The five shell tabs (D-01/D-02). Each route name maps to a glyph, an i18n
 * caption key, and an i18n a11y-label key. The glyphs come from `@expo/vector-icons`
 * (D-09) per the UI-SPEC Copywriting tab table.
 */
const TAB_META: Record<
  string,
  { icon: GlyphDescriptor; captionKey: string; a11yKey: string }
> = {
  Carrera: {
    icon: { family: 'Ionicons', name: 'newspaper' },
    captionKey: 'ui:shell.tab.career.caption',
    a11yKey: 'ui:shell.tab.career.a11y',
  },
  Vida: {
    icon: { family: 'Ionicons', name: 'heart' },
    captionKey: 'ui:shell.tab.life.caption',
    a11yKey: 'ui:shell.tab.life.a11y',
  },
  Mundo: {
    icon: { family: 'Ionicons', name: 'globe' },
    captionKey: 'ui:shell.tab.world.caption',
    a11yKey: 'ui:shell.tab.world.a11y',
  },
  Historial: {
    icon: { family: 'Ionicons', name: 'time' },
    captionKey: 'ui:shell.tab.history.caption',
    a11yKey: 'ui:shell.tab.history.a11y',
  },
  Ajustes: {
    icon: { family: 'Ionicons', name: 'settings' },
    captionKey: 'ui:shell.tab.settings.caption',
    a11yKey: 'ui:shell.tab.settings.a11y',
  },
};

/**
 * Custom bottom `tabBar` for the shell (UI-SPEC Shell Surface 1 / D-02). Renders
 * five `flex:1` items via our own `Glyph` + `Text` primitives + theme (NOT the
 * default RN tab bar) so the active tab glyph+caption render in `accent` and the
 * inactive ones in `textMuted` — the ONE chrome use of accent (UI-SPEC §Color).
 * Each item is `accessibilityRole="tab"` with an i18n a11y label (CD-04). Captions
 * use the `label` type role; chrome text clamps at 1.5× font scale (D-17).
 */
export function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.bgInk,
          borderTopColor: colors.surface,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = TAB_META[route.name];
        if (!meta) return null;
        const isActive = state.index === index;
        const tint = isActive ? colors.accent : colors.textMuted;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isActive && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={t(meta.a11yKey)}
            onPress={onPress}
            style={styles.item}
          >
            <Glyph icon={meta.icon} size={GLYPH_SIZE} color={tint} />
            <Text
              variant="label"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[styles.caption, { color: tint }]}
            >
              {t(meta.captionKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  item: {
    flex: 1,
    minHeight: TAB_BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  caption: {
    textAlign: 'center',
  },
});
