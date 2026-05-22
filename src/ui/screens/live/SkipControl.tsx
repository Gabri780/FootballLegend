import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/ui/primitives/Button';
import { spacing } from '@/ui/theme/tokens';

/**
 * 05-01 (D-06 / D-07 / UI-SPEC Surface 5) — the always-visible pinned-footer Skip
 * control. An `outline` text Button "Skip to result" (≥56px content + the OS bottom
 * safe-area inset). Skip is non-destructive — consequences apply identically whether
 * watched or skipped (D-07) — so it needs no confirmation.
 */

const FOOTER_MIN = 56;

export function SkipControl({ onSkip }: { onSkip: () => void }) {
  const { t } = useTranslation(['live']);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md, minHeight: FOOTER_MIN + insets.bottom }]}>
      <Button label={t('live:chrome.skip')} variant="outline" onPress={onSkip} />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    justifyContent: 'center',
  },
});
