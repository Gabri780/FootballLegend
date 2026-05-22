import { fireEvent, render, act } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { CarreraFeed, buildCarreraFeed } from '@/ui/screens/carrera/CarreraFeed';
import { FeedEntry, type FeedEntryModel } from '@/ui/screens/carrera/FeedEntry';
import { useCareerStore } from '@/stores/careerStore';
import type { PlayerV1T, MatchResultV1T, WorldStateV2T } from '@/persistence/schema';

// advanceMatchday is the command the pinned AVANZAR dispatches — mock it so the
// feed test is about the feed/footer wiring, not the sim (verified elsewhere).
const mockAdvance = jest.fn(() => null);
const mockGoTo = jest.fn();
jest.mock('@/stores/commands/advanceMatchday', () => ({
  advanceMatchday: () => mockAdvance(),
  goToMatchday: (r: unknown) => mockGoTo(r),
  LIFE_BEATS_PER_SEASON: 9,
}));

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
          {node}
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}

function seededPlayer(): PlayerV1T {
  return {
    id: 'p1',
    rawName: 'Sam Carter',
    ovr: 70,
    contract: { clubId: 'club_a', yearsRemaining: 3, weeklyWage: 1, signingBonus: 0, releaseClause: null, performanceClauses: [] },
  } as unknown as PlayerV1T;
}

function match(week: number, goals: number): MatchResultV1T {
  return {
    fixtureId: `f.1.${week}`,
    season: 1,
    week,
    homeId: 'club_a',
    awayId: 'club_b',
    homeGoals: goals,
    awayGoals: 0,
    playerLine: { playerId: 'p1', clubId: 'club_a', minutes: 90, goals, assists: 0, rating: 7.0 },
  };
}

function worldWith(matches: MatchResultV1T[], matchdaysPerSeason = 34): WorldStateV2T {
  return {
    leagues: {
      NL1: {
        leagueId: 'NL1',
        clubs: ['club_a', 'club_b'],
        squads: {},
        calendar: { season: 1, week: 1, fixtures: [], matchdaysPerSeason },
        table: { rows: [] },
      },
    },
    row: { clubs: [] },
    competitions: {},
    namedStars: [],
    clubOveralls: {},
    seasonAwards: [],
    matchHistory: matches,
  } as unknown as WorldStateV2T;
}

beforeEach(() => {
  mockAdvance.mockReset();
  mockAdvance.mockReturnValue(null);
  mockGoTo.mockReset();
  act(() => useCareerStore.getState().clearAll());
});

afterEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('FeedEntry renders all four entry types (D-03/D-04)', () => {
  const types: FeedEntryModel[] = [
    { kind: 'match', id: 'm1', season: 1, week: 5, homeId: 'club_a', awayId: 'club_b', homeGoals: 2, awayGoals: 1, result: 'win', line: { minutes: 90, goals: 1, assists: 1, rating: 8.2 } },
    { kind: 'news', id: 'n1', season: 1, week: 5, headlineKey: 'feed.empty.heading', source: 'Wire' },
    { kind: 'life-beat', id: 'l1', season: 1, week: 0, systemId: 'money', bodyKey: 'life.money.netWorth', delta: 5 },
    { kind: 'cascade', id: 'c1', season: 1, week: 0, steps: [{ systemId: 'image', delta: -3, narrateKey: 'life.cascade.exposureRisk' }] },
  ];

  it('renders a match entry with its scoreline + a Match category Pill', () => {
    const { getByText, getAllByText } = render(provider(<FeedEntry entry={types[0]} />));
    expect(getByText(i18n.t('ui:feed.category.match'))).toBeTruthy();
    expect(getAllByText(/2-1/).length).toBeGreaterThanOrEqual(1);
  });

  it('renders news, life-beat, and cascade entries', () => {
    const news = render(provider(<FeedEntry entry={types[1]} />));
    expect(news.getByText('Wire')).toBeTruthy();

    const life = render(provider(<FeedEntry entry={types[2]} />));
    expect(life.getByText(i18n.t('ui:life.systems.money'))).toBeTruthy();
    expect(life.getByText(i18n.t('ui:life.money.netWorth'))).toBeTruthy();
    expect(life.getByText('+5')).toBeTruthy();

    const cascade = render(provider(<FeedEntry entry={types[3]} />));
    // The cascade reuses the Phase-3 CascadeCard (its system Pill + delta render).
    expect(cascade.getByText(i18n.t('ui:life.systems.image'))).toBeTruthy();
    expect(cascade.getByText('-3')).toBeTruthy();
  });
});

describe('buildCarreraFeed (reverse-chronological)', () => {
  it('orders the player\'s matches newest-first by week', () => {
    const feed = buildCarreraFeed({
      playerId: 'p1',
      matchHistory: [match(1, 1), match(3, 2), match(2, 0)],
      lifeLog: [],
      currentSeason: 1,
    });
    expect(feed.map((e) => (e.kind === 'match' ? e.week : -1))).toEqual([3, 2, 1]);
  });

  it('mixes life beats in with matches', () => {
    const feed = buildCarreraFeed({
      playerId: 'p1',
      matchHistory: [match(2, 1)],
      lifeLog: [{ eventId: 'rel.x', systemId: 'relationships', bodyKey: 'life.relationships.title' }],
      currentSeason: 1,
    });
    expect(feed.some((e) => e.kind === 'match')).toBe(true);
    expect(feed.some((e) => e.kind === 'life-beat')).toBe(true);
  });
});

describe('CarreraFeed shell (D-03/D-04/D-07, UI-01)', () => {
  it('shows the empty state when there is no log', () => {
    act(() => useCareerStore.setState({ player: seededPlayer(), world: worldWith([]) }));
    const { getByText } = render(provider(<CarreraFeed />));
    expect(getByText(i18n.t('ui:feed.empty.heading'))).toBeTruthy();
    expect(getByText(i18n.t('ui:feed.empty.body'))).toBeTruthy();
  });

  it('the pinned AVANZAR footer dispatches advanceMatchday', () => {
    act(() => useCareerStore.setState({ player: seededPlayer(), world: worldWith([match(3, 1)]) }));
    const { getByText } = render(provider(<CarreraFeed />));
    fireEvent.press(getByText(i18n.t('ui:feed.advance')));
    expect(mockAdvance).toHaveBeenCalledTimes(1);
  });

  it('switches the AVANZAR caption to end-of-season at a season boundary', () => {
    act(() =>
      useCareerStore.setState({
        player: seededPlayer(),
        world: worldWith([match(34, 1)], 34),
        currentDate: { season: 1, week: 34 },
      }),
    );
    const { getByText, queryByText } = render(provider(<CarreraFeed />));
    expect(getByText(i18n.t('ui:feed.advanceSeasonEnd'))).toBeTruthy();
    expect(queryByText(i18n.t('ui:feed.advance'))).toBeNull();
  });

  it('only NEW top entries carry the entering animation; existing rows do not', () => {
    const newEntry: FeedEntryModel = { kind: 'match', id: 'mNew', season: 1, week: 9, homeId: 'club_a', awayId: 'club_b', homeGoals: 3, awayGoals: 0, result: 'win', line: { minutes: 90, goals: 2, assists: 0, rating: 9.0 } };
    const oldEntry: FeedEntryModel = { kind: 'match', id: 'mOld', season: 1, week: 8, homeId: 'club_a', awayId: 'club_b', homeGoals: 1, awayGoals: 1, result: 'draw', line: { minutes: 90, goals: 0, assists: 0, rating: 6.5 } };

    // The Animated.View mock forwards the `entering` prop; a NEW entry's top node
    // carries it (the FadeInDown layout animation), an existing row does not.
    const fresh = render(provider(<FeedEntry entry={newEntry} animateIn />));
    const enteringNodes = fresh.UNSAFE_root.findAll(
      (n: { props: Record<string, unknown> }) => n.props.entering != null && typeof n.props.entering === 'object',
    );
    expect(enteringNodes.length).toBeGreaterThanOrEqual(1);

    const stable = render(provider(<FeedEntry entry={oldEntry} animateIn={false} />));
    const stableEntering = stable.UNSAFE_root.findAll(
      (n: { props: Record<string, unknown> }) => n.props.entering != null && typeof n.props.entering === 'object',
    );
    expect(stableEntering.length).toBe(0);
  });

  it('a cascade feed entry carries the reveal animation when new', () => {
    const cascade: FeedEntryModel = { kind: 'cascade', id: 'cNew', season: 1, week: 0, steps: [{ systemId: 'money', delta: 1000, money: true }] };
    const { UNSAFE_root } = render(provider(<FeedEntry entry={cascade} animateIn />));
    const enteringNodes = UNSAFE_root.findAll(
      (n: { props: Record<string, unknown> }) => n.props.entering != null && typeof n.props.entering === 'object',
    );
    expect(enteringNodes.length).toBeGreaterThanOrEqual(1);
  });
});
