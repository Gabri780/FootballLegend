import { act, fireEvent, render } from '@testing-library/react-native';
import type { ComponentType, ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { i18n } from '@/i18n';
import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { Text as RNText } from 'react-native';
import { loadLeague } from '@/content/leagueProvider';
import { HubScreen } from '@/ui/screens/career/hub';

const S = createNativeStackNavigator();

// A marker the `Life` Sink renders so a successful navigate('Life') is observable
// (the existing nav tests use Sink screens; here the Sink renders a probe Text).
const LIFE_SINK_MARKER = 'LIFE_ROUTE_REACHED';

const LifeSink = () => <RNText>{LIFE_SINK_MARKER}</RNText>;

function renderScreen(Component: ComponentType): ReturnType<typeof render> {
  const Sink = () => null as unknown as ReactElement;
  return render(
    <I18nextProvider i18n={i18n}>
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name="Target" component={Component} />
          <S.Screen name="Life" component={LifeSink} />
          <S.Screen name="PlayerCard" component={Sink} />
        </S.Navigator>
      </NavigationContainer>
    </I18nextProvider>,
  );
}

function seedCareer(): void {
  const seed = 'hub-life-entry-seed';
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
  let world = createWorld({ rng });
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

describe('Hub Life entry (gap closure 03-09)', () => {
  it('renders the Life entry affordance', () => {
    const { getByLabelText } = renderScreen(HubScreen);
    expect(getByLabelText('Life')).toBeTruthy();
  });

  it('navigates to the Life route when the Life entry is pressed', () => {
    const { getByLabelText, getByText } = renderScreen(HubScreen);
    fireEvent.press(getByLabelText('Life'));
    // The Life Sink renders its marker only once the 'Life' route mounts.
    expect(getByText(LIFE_SINK_MARKER)).toBeTruthy();
  });

  it('hides the badge Pill when the queue is empty and shows it once seeded', () => {
    const { queryByText, getByText } = renderScreen(HubScreen);
    // Empty queue → no count Pill.
    expect(queryByText('1 new')).toBeNull();

    // Seeding the badge queue triggers the useCareerStore selector subscription,
    // which re-renders the Hub with the count Pill.
    act(() => {
      useCareerStore.getState().enqueueLifeBadge({
        eventId: 'evt.test',
        systemId: 'health',
        bodyKey: 'x.0',
      });
    });
    expect(getByText('1 new')).toBeTruthy();
  });
});
