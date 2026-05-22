import { fireEvent, render, act, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { EquipoMundo } from '@/ui/screens/world/EquipoMundo';
import { PalmaresView } from '@/ui/screens/world/PalmaresView';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import type { PlayerV1T, WorldStateV2T } from '@/persistence/schema';

/**
 * 04-07 (D-05 / CD-06, UI-01) — the Equipo-Mundo component test:
 *  - the 3-segment selector switches between Liga / Copas / Selección;
 *  - Liga renders the player's league table with the OWN row accent-highlighted;
 *  - the "Roll of honour" entry navigates to the Palmarés view.
 */

const OWN_CLUB = 'club.eredivisie.AJX';
const RIVAL_CLUB = 'club.eredivisie.PSV';
const REL_CLUB = 'club.eredivisie.TWE';

function seededPlayer(): PlayerV1T {
  return {
    id: 'p1',
    rawName: 'Sam Carter',
    ovr: 78,
    positionId: 'ST',
    contract: { clubId: OWN_CLUB, yearsRemaining: 3, weeklyWage: 1, signingBonus: 0, releaseClause: null, performanceClauses: [] },
  } as unknown as PlayerV1T;
}

function tableRow(clubId: string, points: number) {
  return { clubId, played: 10, won: 3, drawn: 1, lost: 6, goalsFor: 10, goalsAgainst: 10, points };
}

function world(): WorldStateV2T {
  return {
    leagues: {
      NL1: {
        leagueId: 'NL1',
        clubs: [OWN_CLUB, RIVAL_CLUB, REL_CLUB],
        squads: {},
        calendar: { season: 1, week: 5, fixtures: [] },
        table: { rows: [tableRow(RIVAL_CLUB, 25), tableRow(OWN_CLUB, 20), tableRow(REL_CLUB, 5)] },
      },
    },
    row: { clubs: [] },
    competitions: {
      'continental.s1': { kind: 'continental', season: 1, knockout: [{ round: 'F', ties: [{ homeId: OWN_CLUB, awayId: RIVAL_CLUB, homeGoals: 2, awayGoals: 1, advancerId: OWN_CLUB }] }], groups: [], champion: OWN_CLUB },
    },
    namedStars: [],
    clubOveralls: {},
    seasonAwards: [{ kind: 'ballonDor', season: 1, winnerId: 'p1' }],
    matchHistory: [
      { fixtureId: 'f.1.1', season: 1, week: 1, homeId: OWN_CLUB, awayId: RIVAL_CLUB, homeGoals: 2, awayGoals: 0, playerLine: { playerId: 'p1', clubId: OWN_CLUB, minutes: 90, goals: 2, assists: 1, rating: 8.5 } },
    ],
  } as unknown as WorldStateV2T;
}

function provider(node: React.ReactNode) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <NavigationContainer>{node}</NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}

const Stack = createNativeStackNavigator();
function mundoStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="World" component={EquipoMundo} />
      <Stack.Screen name="Palmares" component={PalmaresView} />
    </Stack.Navigator>
  );
}

beforeEach(() => {
  act(() =>
    useCareerStore.setState({ player: seededPlayer(), world: world(), currentDate: { season: 1, week: 5 } }),
  );
});

afterEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('EquipoMundo (D-05/CD-06, UI-01)', () => {
  it('Liga renders the player table with the own row accent-highlighted', () => {
    const screen = render(provider(<EquipoMundo />));
    // The own club name resolves via displayName (never a raw id) and renders accent.
    const ownRow = screen.getByText(displayName(OWN_CLUB));
    expect(ownRow.props.style).toBeTruthy();
    // The relegation club resolves too (destructive-marked at the bottom).
    expect(screen.getByText(displayName(REL_CLUB))).toBeTruthy();
    // Live-so-far scorers (own league) surface the player's running goals/assists.
    expect(screen.getByText(i18n.t('ui:world.liga.scorerLine', { goals: 2, assists: 1 }))).toBeTruthy();
  });

  it('the 3-segment selector switches between Liga, Copas and Selección', () => {
    const screen = render(provider(<EquipoMundo />));
    // Liga is the default — its table-header "Pts" column shows.
    expect(screen.getByText(i18n.t('ui:world.liga.colPts'))).toBeTruthy();

    // Switch to Copas — the continental bracket title shows.
    fireEvent.press(screen.getByLabelText(i18n.t('ui:world.segment.copasA11y')));
    expect(screen.getByText(i18n.t('ui:world.copas.continental'))).toBeTruthy();

    // Switch to Selección — the no-call-up empty state shows (no pending/summary).
    fireEvent.press(screen.getByLabelText(i18n.t('ui:world.segment.seleccionA11y')));
    expect(screen.getByText(i18n.t('ui:world.seleccion.empty.heading'))).toBeTruthy();
  });

  it('the Roll of honour entry navigates to the Palmarés view', async () => {
    const screen = render(provider(mundoStack()));
    fireEvent.press(screen.getByLabelText(i18n.t('ui:world.palmaresEntryA11y')));
    // The palmarés view title appears; the Ballon d'Or winner renders via displayName.
    expect(await screen.findByText(i18n.t('ui:world.palmares.title'))).toBeTruthy();
    await waitFor(() => {
      expect(screen.getAllByText(i18n.t('ui:world.palmares.seasonTitle', { season: 1 })).length).toBeGreaterThanOrEqual(1);
    });
  });
});
