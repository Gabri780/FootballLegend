import { act, fireEvent } from '@testing-library/react-native';
import { OriginScreen } from '@/ui/screens/character-creation/origin';
import { useCareerStore } from '@/stores/careerStore';
import { countryIds, displayName } from '@/content/contentProvider';
import { renderScreen } from './renderFunnel';
import { hasDisabledButton } from './testUtils';

beforeEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('OriginScreen — funnel step 1', () => {
  it('renders the localized heading without throwing', () => {
    const { getByText } = renderScreen(OriginScreen);
    expect(getByText('Where are you from?')).toBeTruthy();
  });

  it('tapping a country row fires setDraftCountry', () => {
    expect(useCareerStore.getState().playerDraft.countryId).toBeUndefined();
    const firstName = displayName(countryIds()[0]);
    const { getByLabelText } = renderScreen(OriginScreen);
    act(() => {
      fireEvent.press(getByLabelText(firstName));
    });
    expect(useCareerStore.getState().playerDraft.countryId).toBe(countryIds()[0]);
  });

  it('Continue is disabled until a country is selected', () => {
    const { toJSON } = renderScreen(OriginScreen);
    expect(hasDisabledButton(toJSON())).toBe(true);
  });
});
