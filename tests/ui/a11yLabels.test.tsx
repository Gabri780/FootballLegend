import { act, render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { useCareerStore } from '@/stores/careerStore';
import type { LifeStateV3T, PlayerV1T } from '@/persistence/schema';
import type { SlotCardT } from '@/persistence/slotIndex';
import { PersistentHeader } from '@/ui/shell/PersistentHeader';
import { SlotCard } from '@/ui/screens/slots/SlotCard';
import { FeedEntry, type FeedEntryModel } from '@/ui/screens/carrera/FeedEntry';

/**
 * UI-02 / CD-04 — composite-label coherence. Every composite control (the
 * persistent header, a slot card, a feed entry) must expose EXACTLY ONE coherent
 * screen-reader label summarizing its content — never one fragment per inner glyph,
 * Pill, or Text. Inner descendants of a composite control are hidden from the
 * reader (`accessible` on the wrapper / `no-hide-descendants` on redundant tags).
 * Chrome text (header values, slot-card OVR/tags) clamps at 1.5× the OS font scale;
 * body/event copy does NOT clamp.
 */

const S = createNativeStackNavigator();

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

/**
 * The DISTINCT screen-reader announcements a composite control exposes. A single
 * logical `accessible` control surfaces across multiple fiber/host nodes (the
 * Pressable component + its rendered host View both carry the props), so we count
 * the set of unique `accessibilityLabel` values — one entry per coherent label.
 */
function accessibleLabels(root: {
  findAll: (p: (n: { props: Record<string, unknown> }) => boolean) => { props: Record<string, unknown> }[];
}): string[] {
  const labels = new Set<string>();
  for (const n of root.findAll(
    (x) => x.props.accessible === true && typeof x.props.accessibilityLabel === 'string',
  )) {
    labels.add(n.props.accessibilityLabel as string);
  }
  return [...labels];
}

// --- PersistentHeader ------------------------------------------------------

function seededPlayer(): PlayerV1T {
  return {
    id: 'p1',
    nameKey: null,
    rawName: 'Sam Carter',
    age: 17,
    countryId: 'eng',
    positionId: 'ST',
    attributes: {
      pace: 70,
      shooting: 72,
      passing: 60,
      dribbling: 68,
      defending: 40,
      physical: 65,
      subStats: {} as PlayerV1T['attributes']['subStats'],
    },
    ovr: 68,
    specialty: 'Finisher',
    contract: {
      clubId: 'club_a',
      yearsRemaining: 3,
      weeklyWage: 10_000,
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    },
    agentQuality: 0.5,
  } as unknown as PlayerV1T;
}

function seededLife(netWorth: number, reputation: number): LifeStateV3T {
  return {
    relationships: { partner: null, children: [], family: {} },
    money: { netWorth, weeklyWage: 50_000, assets: [], investments: [], sponsors: [] },
    image: { reputation },
    health: {
      injury: null,
      mental: 70,
      lifestyle: { diet: 'normal', training: 'normal' },
      proneness: 0.4,
    },
    arcs: {},
    flags: {},
    beatIndex: 0,
  } as unknown as LifeStateV3T;
}

function renderHeader(): ReturnType<typeof render> {
  const Sink = () => null;
  return render(
    provider(
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name="Home" component={PersistentHeader} />
          <S.Screen name="PlayerCard" component={Sink} />
        </S.Navigator>
      </NavigationContainer>,
    ),
  );
}

describe('PersistentHeader composite label (UI-02 / CD-04)', () => {
  beforeEach(() => {
    act(() => {
      useCareerStore.getState().clearAll();
      useCareerStore.setState({
        player: seededPlayer(),
        life: seededLife(1_200_000, 78),
        currentDate: { season: 3, week: 5 },
      });
    });
  });
  afterEach(() => act(() => useCareerStore.getState().clearAll()));

  it('exposes ONE composite label that includes all four CD-05 values', () => {
    const { getByLabelText } = renderHeader();
    // age = 17 + (season 3 - 1) = 19.
    const label = i18n.t('ui:shell.header.a11y', {
      club: 'club_a',
      age: 19,
      season: 3,
      net: '€1.2M',
      rep: 78,
    });
    const node = getByLabelText(label);
    expect(node).toBeTruthy();
    // The header summarizes club, age, season, net €, and reputation in one read.
    expect(label).toMatch(/club_a/);
    expect(label).toMatch(/19/);
    expect(label).toMatch(/€1\.2M/);
    expect(label).toMatch(/78/);
  });

  it('groups its inner glyphs/values under a single accessible node (no per-glyph reads)', () => {
    const { UNSAFE_root } = renderHeader();
    // Exactly one coherent announcement: the whole header. Inner Text/Glyph are
    // not separately announced because the Pressable wrapper is `accessible`.
    expect(accessibleLabels(UNSAFE_root)).toHaveLength(1);
  });

  it('clamps its chrome values at 1.5× the OS font scale', () => {
    const { UNSAFE_root } = renderHeader();
    const clamped = UNSAFE_root.findAll(
      (n: { props: Record<string, unknown> }) => n.props.maxFontSizeMultiplier === 1.5,
    );
    // Club name + age·season + net € + reputation are all chrome (clamped).
    expect(clamped.length).toBeGreaterThanOrEqual(4);
  });
});

// --- SlotCard --------------------------------------------------------------

function slotCard(over: Partial<SlotCardT> = {}): SlotCardT {
  return {
    seed: 'seed-x',
    rawName: 'Sam Carter',
    clubId: 'club_a',
    age: 23,
    season: 6,
    ovr: 71,
    netWorth: 1_200_000,
    reputation: 78,
    ...over,
  };
}

function renderSlotCard(onPress = jest.fn(), onDelete = jest.fn()) {
  const card = slotCard();
  const accessibilityLabel = i18n.t('ui:slots.cardA11y', {
    name: card.rawName,
    club: 'club_a',
    age: card.age,
    season: card.season,
    ovr: card.ovr,
  });
  const deleteAccessibilityLabel = i18n.t('ui:slots.deleteA11y', { name: card.rawName });
  return {
    accessibilityLabel,
    deleteAccessibilityLabel,
    ...render(
      provider(
        <SlotCard
          card={card}
          onPress={onPress}
          onDelete={onDelete}
          accessibilityLabel={accessibilityLabel}
          deleteAccessibilityLabel={deleteAccessibilityLabel}
        />,
      ),
    ),
  };
}

describe('SlotCard composite label (UI-02 / CD-04)', () => {
  it('exposes ONE composite label for the card body (name/club/age/season/OVR)', () => {
    const { accessibilityLabel, getByLabelText } = renderSlotCard();
    expect(getByLabelText(accessibilityLabel)).toBeTruthy();
    expect(accessibilityLabel).toMatch(/Sam Carter/);
    expect(accessibilityLabel).toMatch(/club_a/);
    expect(accessibilityLabel).toMatch(/71/); // OVR
  });

  it('keeps the destructive delete affordance as a SEPARATE accessible node', () => {
    const { deleteAccessibilityLabel, getByLabelText } = renderSlotCard();
    expect(getByLabelText(deleteAccessibilityLabel)).toBeTruthy();
  });

  it('announces exactly two coherent labels: the card body and the delete button', () => {
    const { accessibilityLabel, deleteAccessibilityLabel, UNSAFE_root } = renderSlotCard();
    // The redundant age·season / net € / reputation tag Pills are hidden
    // (no-hide-descendants) — they are already in the composite body label.
    const labels = accessibleLabels(UNSAFE_root);
    expect(labels).toHaveLength(2);
    expect(labels).toContain(accessibilityLabel);
    expect(labels).toContain(deleteAccessibilityLabel);
  });

  it('clamps its chrome values (OVR + tags) at 1.5× the OS font scale', () => {
    const { UNSAFE_root } = renderSlotCard();
    const clamped = UNSAFE_root.findAll(
      (n: { props: Record<string, unknown> }) => n.props.maxFontSizeMultiplier === 1.5,
    );
    // OVR display + the three tag Pills.
    expect(clamped.length).toBeGreaterThanOrEqual(4);
  });
});

// --- FeedEntry -------------------------------------------------------------

const matchEntry: FeedEntryModel = {
  kind: 'match',
  id: 'm1',
  season: 1,
  week: 5,
  homeId: 'club_a',
  awayId: 'club_b',
  homeGoals: 2,
  awayGoals: 1,
  result: 'win',
  line: { minutes: 90, goals: 1, assists: 1, rating: 8.2 },
};
const newsEntry: FeedEntryModel = {
  kind: 'news',
  id: 'n1',
  season: 1,
  week: 5,
  headlineKey: 'feed.empty.heading',
  source: 'Wire',
};
const lifeEntry: FeedEntryModel = {
  kind: 'life-beat',
  id: 'l1',
  season: 1,
  week: 0,
  systemId: 'money',
  bodyKey: 'life.money.netWorth',
  delta: 5,
};
const cascadeEntry: FeedEntryModel = {
  kind: 'cascade',
  id: 'c1',
  season: 1,
  week: 0,
  steps: [{ systemId: 'image', delta: -3, narrateKey: 'life.cascade.exposureRisk' }],
};

describe('FeedEntry composite label (UI-02 / CD-04)', () => {
  it('exposes ONE composite label per entry — match', () => {
    const { UNSAFE_root } = render(provider(<FeedEntry entry={matchEntry} />));
    const labels = accessibleLabels(UNSAFE_root);
    expect(labels).toHaveLength(1);
    // The match label coherently summarizes both clubs, the scoreline, and result.
    const label = labels[0];
    expect(label).toMatch(/club_a/);
    expect(label).toMatch(/club_b/);
    expect(label).toMatch(/2/);
    expect(label).toMatch(/won/i);
  });

  it('exposes ONE composite label per entry — news / life-beat / cascade', () => {
    for (const entry of [newsEntry, lifeEntry, cascadeEntry]) {
      const { UNSAFE_root } = render(provider(<FeedEntry entry={entry} />));
      expect(accessibleLabels(UNSAFE_root)).toHaveLength(1);
    }
  });

  it('does NOT clamp the body/event copy font scale', () => {
    const { getByText } = render(provider(<FeedEntry entry={newsEntry} />));
    // The news headline reflows freely (no maxFontSizeMultiplier); only the source
    // Pill (chrome) clamps. `ui` is the default namespace so the bare key resolves.
    const headline = getByText(i18n.t('ui:feed.empty.heading', { season: 1 }));
    expect(headline.props.maxFontSizeMultiplier).toBeUndefined();
  });
});
