import { render } from '@testing-library/react-native';
import { createElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { PalmaresYearBlock } from '@/ui/screens/world/PalmaresYearBlock';
import type { PalmaresYear } from '@/ui/screens/world/worldReadModel';
import { displayName } from '@/content/contentProvider';

/**
 * 04-07 (INFRA-04 / Pitfall 4 / T-04-07-01) — the Palmarés real-name-safety
 * regression test. This is a LOAD-BEARING acceptance criterion: the roll of honour
 * is the highest real-name-leakage surface in Phase 4 (the Phase-2 G1 lesson — 6
 * league labels + 96 club names were a DATA OMISSION; `displayName()`'s `?? id`
 * fallback then exposed RAW ids to the UI).
 *
 * It guards two failure classes at the component level (complementing the build-time
 * `sweep:realnames`):
 *  (a) every rendered winner name equals the `displayName()` output — never a raw
 *      `club.*` / entity id, never a real club name;
 *  (b) every champion-eligible entity id resolves to a DISTINCT dictionary entry
 *      (`displayName(id) !== id`) — i.e. dictionary coverage exists, so the G1
 *      missing-entry → raw-id-fallback class of leak fails the test.
 */

// A representative season's champion-eligible ids: a domestic-league champion, the
// continental champion, the Euros + World Cup winners, and the Ballon d'Or winner.
// These mirror the entity-id schemes buildPalmares() surfaces (real club ids that
// resolve to fictional names; a national-team filler for the international cups).
const CHAMPION_IDS = {
  league: 'club.eredivisie.AJX',
  continental: 'club.eredivisie.PSV',
  worldCup: 'country.NL',
  euros: 'country.ES',
  ballonDor: 'club.eredivisie.FEY',
} as const;

const RAW_ID_RE = /\b(club|league|country|star)\.[A-Za-z0-9.]+/;

function yearFixture(): PalmaresYear {
  return {
    season: 1,
    winners: [
      { key: 'league:NL1', competitionKind: 'league', leagueId: 'NL1', winnerId: CHAMPION_IDS.league },
      { key: 'continental', competitionKind: 'continental', winnerId: CHAMPION_IDS.continental },
      { key: 'worldCup', competitionKind: 'worldCup', winnerId: CHAMPION_IDS.worldCup },
      { key: 'euros', competitionKind: 'euros', winnerId: CHAMPION_IDS.euros },
      { key: 'ballonDor', competitionKind: 'ballonDor', winnerId: CHAMPION_IDS.ballonDor },
    ],
  };
}

function provider(node: React.ReactNode) {
  return createElement(
    I18nextProvider,
    { i18n },
    createElement(
      ThemeProvider,
      null,
      createElement(
        SafeAreaProvider,
        {
          initialMetrics: {
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          },
        },
        node,
      ),
    ),
  );
}

describe('Palmarés real-name safety (INFRA-04 / Pitfall 4)', () => {
  it('renders each winner via displayName() — never a raw entity id, never a real name', () => {
    const year = yearFixture();
    const screen = render(provider(createElement(PalmaresYearBlock, { year })));

    for (const winner of year.winners) {
      const resolved = displayName(winner.winnerId);
      // The fictional display name must be present in the rendered tree…
      expect(screen.getAllByText(resolved).length).toBeGreaterThanOrEqual(1);
      // …and the RAW id must NOT have leaked into the rendered text.
      expect(screen.queryByText(winner.winnerId)).toBeNull();
      expect(resolved).not.toMatch(RAW_ID_RE);
    }
  });

  it('fails if any champion-eligible entity id lacks a DISTINCT dictionary entry (G1 coverage guard)', () => {
    for (const id of Object.values(CHAMPION_IDS)) {
      const resolved = displayName(id);
      // A missing dictionary entry would fall back to the raw id (`displayName(id) === id`)
      // — the exact Phase-2 G1 leak. Coverage means the resolved name DIFFERS from the id.
      expect(resolved).not.toBe(id);
      expect(resolved).not.toMatch(RAW_ID_RE);
      expect(resolved.length).toBeGreaterThan(0);
    }
  });
});
