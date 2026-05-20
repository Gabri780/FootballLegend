import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '@/ui/theme/tokens';

interface ScreenProps {
  children: ReactNode;
}

/**
 * Root layout primitive (UI-SPEC Surface inventory — every screen wraps in this).
 * SafeAreaView from react-native-safe-area-context (no hardcoded status-bar
 * padding per UI-SPEC L49); dark ink background; md horizontal + xl top padding.
 */
export function Screen({ children }: ScreenProps) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bgInk,
  },
  inner: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
  },
});
