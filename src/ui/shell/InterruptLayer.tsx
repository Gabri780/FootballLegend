import { StyleSheet, View } from 'react-native';
import { CallUpScreen } from '@/ui/screens/career/call-up';
import { LifeEventModal } from '@/ui/screens/life/LifeEventModal';
import { useTheme } from '@/ui/theme/ThemeContext';
import { useCareerStore } from '@/stores/careerStore';

/**
 * The global blocking interrupt layer (D-08). Mounts over ANY tab whenever a
 * durable pending decision exists in the store, rendering the established blocking-
 * decision surface full-screen above the tab navigator. The decision MUST resolve
 * before the player can navigate — the `BackHandler` (CD-01) consumes the hardware
 * back unconditionally while this is mounted (see interruptState), and the layer
 * paints an opaque screen-background fill so the underlying tab is not interactive.
 *
 * Store-driven interrupts surfaced here: a pending national-team call-up
 * (`pendingCallup`) and a pending MAJOR life event (`pendingLifeEvent`). Each
 * reuses its existing self-contained decision screen (which reads its own pending
 * state and dispatches into the command layer on resolve), so the layer is a thin
 * blocking host, not a re-implementation. Contract-renewal + the transfer inbox +
 * the season gala remain pushed onto the Carrera stack by the command layer; the
 * call-up + life-event are the two that interrupt mid-flow over any tab.
 */
export function InterruptLayer() {
  const { colors } = useTheme();
  const pendingCallup = useCareerStore((s) => s.pendingCallup);
  const pendingLifeEvent = useCareerStore((s) => s.pendingLifeEvent);

  if (!pendingCallup && !pendingLifeEvent) return null;

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.layer, { backgroundColor: colors.bgInk }]}
      // The layer captures all touches so the tab beneath is non-interactive until
      // the decision resolves (D-08 — blocking).
      pointerEvents="auto"
    >
      {pendingCallup ? <CallUpScreen /> : <LifeEventModal />}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    // Above the tab navigator + persistent header in the shell stacking order.
    zIndex: 100,
    elevation: 100,
  },
});
