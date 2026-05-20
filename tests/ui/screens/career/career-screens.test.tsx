import { act } from '@testing-library/react-native';
import type { ComponentType, ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render } from '@testing-library/react-native';
import { i18n } from '@/i18n';
import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { HubScreen } from '@/ui/screens/career/hub';
import { ContractRenewalScreen } from '@/ui/screens/career/contract-renewal';

const S = createNativeStackNavigator();

function renderScreen(
  Component: ComponentType,
  params?: object,
): ReturnType<typeof render> {
  const Sink = () => null as unknown as ReactElement;
  return render(
    <I18nextProvider i18n={i18n}>
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name="Target" component={Component} initialParams={params} />
          <S.Screen name="PlayerCard" component={Sink} />
          <S.Screen name="SubStats" component={Sink} />
          <S.Screen name="Matchday" component={Sink} />
          <S.Screen name="EosSummary" component={Sink} />
          <S.Screen name="Hub" component={Sink} />
        </S.Navigator>
      </NavigationContainer>
    </I18nextProvider>,
  );
}

function seedCareer(opts: { yearsRemaining?: number } = {}): void {
  const seed = 'career-screens-seed';
  const rng = new Rng(seed);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs[0].id;
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.BR',
    clubId,
    rawName: 'Card Tester',
    rng,
  });
  if (opts.yearsRemaining !== undefined) {
    player.contract.yearsRemaining = opts.yearsRemaining;
  }
  let world = createWorld({ leagueId: 'NL1', rng });
  world = insertPlayerIntoSquad(world, player, clubId);

  const store = useCareerStore.getState();
  store.clearAll();
  useWorldStore.getState().clear();
  store.commitCareer({
    seed,
    player,
    world: toPersistedWorld(world),
    rngState: rng.snapshot(),
  });
  store.setCurrentDate({ season: 1, week: 1 });
}

beforeEach(() => {
  act(() => seedCareer());
});

afterEach(() => {
  act(() => {
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
  });
});

describe('Career Hub (UI-SPEC Surface #7)', () => {
  it('renders the matchday label and the Advance matchday CTA', () => {
    const { getByText } = renderScreen(HubScreen);
    expect(getByText('Matchday 1 / 34')).toBeTruthy();
    expect(getByText('Advance matchday')).toBeTruthy();
  });

  it('shows the player OVR and season label', () => {
    const { getByText } = renderScreen(HubScreen);
    const ovr = useCareerStore.getState().player!.ovr;
    expect(getByText(String(ovr))).toBeTruthy();
    expect(getByText('Season 1')).toBeTruthy();
  });
});

describe('Contract Renewal modal (UI-SPEC Surface #12)', () => {
  it('renders the title and both Renew/Wait CTAs when the contract is up', () => {
    act(() => seedCareer({ yearsRemaining: 0 }));
    const { getByText } = renderScreen(ContractRenewalScreen);
    expect(getByText('Contract Renewal')).toBeTruthy();
    expect(getByText('Renew')).toBeTruthy();
    expect(getByText('Wait')).toBeTruthy();
  });
});
