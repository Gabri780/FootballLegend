import { act, fireEvent } from '@testing-library/react-native';
import { StartingClubScreen } from '@/ui/screens/character-creation/starting-club';
import { useCareerStore } from '@/stores/careerStore';
import { loadLeague } from '@/content/leagueProvider';
import { displayName } from '@/content/contentProvider';
import { renderScreen } from './renderFunnel';
import { hasDisabledButton } from './testUtils';

beforeEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('StartingClubScreen — funnel step 4', () => {
  it('renders the localized heading without throwing', () => {
    const { getByText } = renderScreen(StartingClubScreen);
    expect(getByText('Pick a starting club')).toBeTruthy();
  });

  it('lists all 18 Eredivisie clubs and tapping one fires setDraftClub', () => {
    const clubs = loadLeague('league.NL1').clubs;
    expect(clubs).toHaveLength(18);
    const firstClub = clubs[0];
    const { getByLabelText } = renderScreen(StartingClubScreen);
    act(() => {
      fireEvent.press(getByLabelText(displayName(firstClub.id)));
    });
    expect(useCareerStore.getState().playerDraft.clubId).toBe(firstClub.id);
  });

  it('Continue is disabled until a club is selected', () => {
    const { toJSON } = renderScreen(StartingClubScreen);
    expect(hasDisabledButton(toJSON())).toBe(true);
  });
});
