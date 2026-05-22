import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

interface ScreenProps {
  children: ReactNode;
}

/**
 * Root layout primitive (UI-SPEC Surface inventory — every screen wraps in this).
 * SafeAreaView from react-native-safe-area-context (no hardcoded status-bar
 * padding per UI-SPEC L49); dark ink background; md horizontal + xl top padding.
 */
export function Screen({ children }: ScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgInk }]}>
      <View style={styles.inner}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
  },
});
