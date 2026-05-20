import { act, fireEvent } from '@testing-library/react-native';
import { AttributesScreen } from '@/ui/screens/character-creation/attributes';
import { useCareerStore } from '@/stores/careerStore';
import { renderScreen } from './renderFunnel';
import { hasDisabledButton } from './testUtils';

beforeEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('AttributesScreen — funnel step 3 (specialty)', () => {
  it('renders the localized heading without throwing', () => {
    const { getByText } = renderScreen(AttributesScreen);
    expect(getByText('Pick a specialty')).toBeTruthy();
  });

  it('tapping the Finisher card fires setDraftSpecialty("Finisher")', () => {
    const { getByLabelText } = renderScreen(AttributesScreen);
    act(() => {
      fireEvent.press(getByLabelText('Finisher'));
    });
    expect(useCareerStore.getState().playerDraft.specialty).toBe('Finisher');
  });

  it('Continue is disabled until a specialty is selected', () => {
    const { toJSON } = renderScreen(AttributesScreen);
    expect(hasDisabledButton(toJSON())).toBe(true);
  });
});
