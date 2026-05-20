import { act, fireEvent } from '@testing-library/react-native';
import { ConfirmScreen } from '@/ui/screens/character-creation/confirm';
import { useCareerStore } from '@/stores/careerStore';
import { loadLeague } from '@/content/leagueProvider';
import { countryIds } from '@/content/contentProvider';
import { RawPlayerName } from '@/persistence/schema';
import { renderScreen } from './renderFunnel';
import { hasDisabledButton } from './testUtils';

const INVALID_NAME = `bad${String.fromCharCode(9)}name`; // contains a TAB control char
const VALID_NAME = `Jos${String.fromCharCode(233)} O'Brien-Smith`; // "José O'Brien-Smith"

/** Seed a fully-complete draft (all 4 prior picks) so Confirm renders the preview. */
function seedCompleteDraft() {
  const store = useCareerStore.getState();
  store.clearAll();
  store.setDraftCountry(countryIds()[0]);
  store.setDraftPosition('ST');
  store.setDraftSpecialty('Finisher');
  store.setDraftClub(loadLeague('league.NL1').clubs[0].id);
}

beforeEach(() => {
  act(() => seedCompleteDraft());
});

describe('ConfirmScreen — funnel step 5', () => {
  it('renders the localized heading and the OVR preview without throwing', () => {
    const { getByText } = renderScreen(ConfirmScreen);
    expect(getByText('Ready to debut?')).toBeTruthy();
    expect(getByText('OVR')).toBeTruthy();
  });

  it('RawPlayerName rejects a control char and accepts a real name', () => {
    expect(RawPlayerName.safeParse(VALID_NAME).success).toBe(true);
    expect(RawPlayerName.safeParse(INVALID_NAME).success).toBe(false);
  });

  it('shows the name error + keeps Start career disabled for a control-char name', () => {
    const { getByLabelText, getByText, toJSON } = renderScreen(ConfirmScreen);
    act(() => {
      fireEvent.changeText(getByLabelText('Player name'), INVALID_NAME);
    });
    expect(getByText("Use letters, numbers, spaces, and ' - . only (max 40)")).toBeTruthy();
    expect(hasDisabledButton(toJSON())).toBe(true);
  });

  it('accepts a valid name and enables Start career', () => {
    const { getByLabelText, toJSON } = renderScreen(ConfirmScreen);
    act(() => {
      fireEvent.changeText(getByLabelText('Player name'), VALID_NAME);
    });
    expect(hasDisabledButton(toJSON())).toBe(false);
  });
});
