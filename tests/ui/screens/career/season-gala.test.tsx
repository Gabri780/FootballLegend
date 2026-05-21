import type { ComponentType, ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render } from '@testing-library/react-native';
import { i18n } from '@/i18n';
import { useCareerStore, type GalaView } from '@/stores/careerStore';
import { SeasonGalaScreen } from '@/ui/screens/career/season-gala';
import { displayName } from '@/content/contentProvider';

const S = createNativeStackNavigator();

function renderScreen(Component: ComponentType): ReturnType<typeof render> {
  const Sink = () => null as unknown as ReactElement;
  return render(
    <I18nextProvider i18n={i18n}>
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name="Target" component={Component} />
          <S.Screen name="TransferInbox" component={Sink} />
          <S.Screen name="ContractRenewal" component={Sink} />
          <S.Screen name="Hub" component={Sink} />
          <S.Screen name="CallUp" component={Sink} />
          <S.Screen name="TournamentSummary" component={Sink} />
        </S.Navigator>
      </NavigationContainer>
    </I18nextProvider>,
  );
}

/**
 * 02-04 (WORLD-04 / D-27) — gala render test. The card shows the four award
 * winners, the domestic-cup champions, and highlights a player win. Star + club
 * names resolve via contentProvider (never inlined).
 */
describe('SeasonGalaScreen', () => {
  function setGala(over: Partial<GalaView> = {}): GalaView {
    const gala: GalaView = {
      season: 4,
      awards: [
        { kind: 'ballonDor', winnerId: 'star.000' },
        { kind: 'goldenBoot', winnerId: 'star.001', value: 31 },
        { kind: 'leagueMvp', winnerId: 'star.002', leagueId: 'ENG' },
        { kind: 'nationalRanking', winnerId: 'country.ESP' },
      ],
      domesticCupChampions: { ENG: 'club.eng.LON', ESP: 'club.esp.MAD' },
      playerWon: false,
      headlines: [],
      ...over,
    };
    useCareerStore.setState({ lastGala: gala });
    return gala;
  }

  it('renders the four award winners resolved via contentProvider', () => {
    setGala();
    const { getByText } = renderScreen(SeasonGalaScreen);
    // Ballon d'Or + Golden Boot winners shown by their resolved display names.
    expect(getByText(displayName('star.000'))).toBeTruthy();
    expect(getByText(displayName('star.001'))).toBeTruthy();
    expect(getByText(displayName('star.002'))).toBeTruthy();
  });

  it('shows the per-league domestic-cup champions (D-13 palmarès)', () => {
    setGala();
    const { getByText } = renderScreen(SeasonGalaScreen);
    expect(getByText(displayName('club.eng.LON'))).toBeTruthy();
    expect(getByText(displayName('club.esp.MAD'))).toBeTruthy();
  });

  it('highlights when the player won an award (D-27)', () => {
    setGala({
      awards: [{ kind: 'ballonDor', winnerId: 'player.user.test' }],
      playerWon: true,
    });
    const { getByText } = renderScreen(SeasonGalaScreen);
    expect(getByText(i18n.t('ui:career.gala.playerWon'))).toBeTruthy();
  });
});
