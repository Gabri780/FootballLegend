import { act, fireEvent } from '@testing-library/react-native';
import { PositionScreen } from '@/ui/screens/character-creation/position';
import { useCareerStore } from '@/stores/careerStore';
import { renderScreen } from './renderFunnel';
import { hasDisabledButton } from './testUtils';

beforeEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('PositionScreen — funnel step 2', () => {
  it('renders the localized heading without throwing', () => {
    const { getByText } = renderScreen(PositionScreen);
    expect(getByText('Pick a position')).toBeTruthy();
  });

  it('tapping the Striker row fires setDraftPosition("ST")', () => {
    const { getByLabelText } = renderScreen(PositionScreen);
    act(() => {
      fireEvent.press(getByLabelText('Striker'));
    });
    expect(useCareerStore.getState().playerDraft.positionId).toBe('ST');
  });

  it('Continue is disabled until a position is selected', () => {
    const { toJSON } = renderScreen(PositionScreen);
    expect(hasDisabledButton(toJSON())).toBe(true);
  });
});
