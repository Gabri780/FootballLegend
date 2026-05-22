import { fireEvent, render, act, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { SlotPicker } from '@/ui/screens/slots/SlotPicker';
import { writeSlotIndex, type SlotCardT, type SlotIndexT } from '@/persistence/slotIndex';
import { createMMKV } from 'react-native-mmkv';

// hydrateSlot is the seam the picker calls on a slot tap — mock it so the test is
// about the picker's wiring (the hydrate path is verified in the persistence tests).
// `mock`-prefixed so jest's hoisted factory may reference it.
const mockHydrateSlot = jest.fn(async (_slotId: number) => ({ fresh: true as const }));
jest.mock('@/persistence/hydrate', () => ({
  hydrateSlot: (slotId: number) => mockHydrateSlot(slotId),
}));

import { useCareerStore } from '@/stores/careerStore';

const mmkv = createMMKV({ id: 'football-legend-save' });

function card(over: Partial<SlotCardT> = {}): SlotCardT {
  return {
    seed: 'seed-x',
    rawName: 'Sam Carter',
    clubId: 'club_a',
    age: 23,
    season: 6,
    ovr: 71,
    netWorth: 1_200_000,
    reputation: 78,
    ...over,
  };
}

function seedIndex(index: SlotIndexT): void {
  writeSlotIndex(index);
}

function renderPicker(onNewCareer = jest.fn(), onSlotPicked = jest.fn()) {
  const utils = render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <SlotPicker onNewCareer={onNewCareer} onSlotPicked={onSlotPicked} />
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
  return { ...utils, onNewCareer, onSlotPicked };
}

beforeEach(() => {
  mockHydrateSlot.mockClear();
  // Reset the shared MMKV save instance so each test starts from a clean index.
  mmkv.clearAll();
  act(() => useCareerStore.getState().clearAll());
});

describe('SlotPicker boot entry (D-11/D-12, PERS-01)', () => {
  it('shows the empty state + a single "New career" CTA when no slots are occupied', () => {
    seedIndex({ slots: {}, lastActive: null });
    const { getByText } = renderPicker();
    expect(getByText(i18n.t('ui:slots.empty.heading'))).toBeTruthy();
    expect(getByText(i18n.t('ui:slots.empty.body'))).toBeTruthy();
    // The single accent CTA in the empty state.
    expect(getByText(i18n.t('ui:slots.newCareer'))).toBeTruthy();
  });

  it('renders one rich card per occupied slot + the "New career" cell at 2 slots', () => {
    seedIndex({
      slots: {
        0: card({ rawName: 'Alpha One', seed: 'seed-0' }),
        1: card({ rawName: 'Beta Two', seed: 'seed-1' }),
      },
      lastActive: 1,
    });
    const { getByText, getAllByText } = renderPicker();
    expect(getByText('Alpha One')).toBeTruthy();
    expect(getByText('Beta Two')).toBeTruthy();
    // Two slots occupied (< 3) → the "New career" cell is present.
    expect(getAllByText(i18n.t('ui:slots.newCareer')).length).toBeGreaterThanOrEqual(1);
  });

  it('hides the "New career" cell once 3 slots are occupied', () => {
    seedIndex({
      slots: {
        0: card({ rawName: 'A', seed: 's0' }),
        1: card({ rawName: 'B', seed: 's1' }),
        2: card({ rawName: 'C', seed: 's2' }),
      },
      lastActive: 0,
    });
    const { queryByText } = renderPicker();
    expect(queryByText(i18n.t('ui:slots.newCareer'))).toBeNull();
  });

  it('calls hydrateSlot with the tapped slot id', async () => {
    seedIndex({
      slots: {
        0: card({ rawName: 'Alpha One', seed: 'seed-0' }),
        1: card({ rawName: 'Beta Two', seed: 'seed-1' }),
      },
      lastActive: 1,
    });
    const { getByLabelText, onSlotPicked } = renderPicker();
    const cardA11y = i18n.t('ui:slots.cardA11y', {
      name: 'Beta Two',
      club: 'club_a',
      age: 23,
      season: 6,
      ovr: 71,
    });
    await act(async () => {
      fireEvent.press(getByLabelText(cardA11y));
    });
    await waitFor(() => expect(mockHydrateSlot).toHaveBeenCalledWith(1));
    await waitFor(() => expect(onSlotPicked).toHaveBeenCalledWith(1));
  });

  it('enters the funnel when "New career" is tapped', () => {
    seedIndex({ slots: { 0: card({ seed: 'seed-0' }) }, lastActive: 0 });
    const { getByLabelText, onNewCareer } = renderPicker();
    fireEvent.press(getByLabelText(i18n.t('ui:slots.newCareer')));
    expect(onNewCareer).toHaveBeenCalledTimes(1);
  });
});
