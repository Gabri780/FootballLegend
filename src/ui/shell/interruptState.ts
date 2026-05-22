import { useCareerStore } from '@/stores/careerStore';
import { useUiStore } from '@/stores/uiStore';

/**
 * The single source of truth for "is a blocking interrupt (D-08) currently
 * active?". A blocking decision is on the table when any durable pending-interrupt
 * store flag is set: a pending national-team call-up, a pending MAJOR life event,
 * or the contract-renewal modal. The `PersistentHeader` suppresses itself, and the
 * `BackHandler` consumes the hardware back unconditionally (CD-01 load-bearing
 * rule), whenever this returns true.
 *
 * Kept as a hook + a plain selector so both the React render path (header) and the
 * imperative back handler can read the same predicate.
 */
export function isInterruptActiveSnapshot(): boolean {
  const career = useCareerStore.getState();
  const ui = useUiStore.getState();
  return Boolean(career.pendingCallup || career.pendingLifeEvent || ui.isContractModalOpen);
}

/** Reactive variant for components that should re-render when the interrupt clears. */
export function useInterruptActive(): boolean {
  const pendingCallup = useCareerStore((s) => s.pendingCallup);
  const pendingLifeEvent = useCareerStore((s) => s.pendingLifeEvent);
  const isContractModalOpen = useUiStore((s) => s.isContractModalOpen);
  return Boolean(pendingCallup || pendingLifeEvent || isContractModalOpen);
}
