import { displayName, countryIds } from '@/content/contentProvider';
import { loadLeague, loadRowClubs } from '@/content/leagueProvider';
import { matchdaysFor } from '@/domain/time/calendar';
import { SIX_LEAGUE_IDS } from '@/domain/world/leagues';

/**
 * Display-name resolution guard (UAT follow-up: raw IDs were leaking onto the
 * gala / hub / national-ranking because content IDs lacked dictionary entries).
 *
 * Every entity ID the content + domain layers actually PRODUCE must resolve to a
 * human-readable name — never fall through displayName()'s `?? id` raw fallback.
 * `displayName(id) !== id` is the load-bearing assertion (the dict never maps an
 * id to itself, so equality means "unresolved").
 */
describe('displayName resolves every produced content ID (no raw-id leak)', () => {
  it('resolves all 6 modeled leagues + their nations + every club', () => {
    for (const lid of SIX_LEAGUE_IDS) {
      const leagueKey = `league.${lid}`;
      expect(displayName(leagueKey)).not.toBe(leagueKey);

      const meta = loadLeague(leagueKey);
      // The league's national-team / award country (3-letter scheme, e.g. country.ENG).
      expect(displayName(meta.country)).not.toBe(meta.country);
      for (const club of meta.clubs) {
        expect(displayName(club.id)).not.toBe(club.id);
      }
    }
  });

  it('resolves the ROW league, every ROW club, and every ROW star nationality', () => {
    expect(displayName('league.ROW')).not.toBe('league.ROW');
    for (const club of loadRowClubs().clubs) {
      expect(displayName(club.id)).not.toBe(club.id);
      // namedStars.ts derives a ROW star's nation from the club id suffix:
      // club.row.XXX -> country.XXX. Each must resolve too.
      const suffix = club.id.split('.').pop() ?? 'ROW';
      const countryKey = `country.${suffix}`;
      expect(displayName(countryKey)).not.toBe(countryKey);
    }
  });

  it('resolves the synthetic tournament filler nations (country.NAT00..NAT33)', () => {
    // intlWindow.buildNations pads a 40-team field with 6 modeled nations + the
    // rest as country.NATnn, so NAT00..NAT33 are reachable.
    for (let i = 0; i <= 33; i++) {
      const key = `country.NAT${String(i).padStart(2, '0')}`;
      expect(displayName(key)).not.toBe(key);
    }
  });
});

describe('countryIds() — Origin picker stays on the ISO origin scheme only', () => {
  it('returns only 2-letter ISO country ids (no ENG/ESP/NAT/ROW pollution)', () => {
    const ids = countryIds();
    expect(ids.length).toBeGreaterThan(20);
    for (const id of ids) {
      expect(id).toMatch(/^country\.[A-Z]{2}$/);
    }
    // The non-origin nations resolve via displayName but are NOT selectable origins.
    expect(ids).not.toContain('country.ENG');
    expect(ids).not.toContain('country.NAT00');
    expect(ids).not.toContain('country.POR');
  });
});

describe('matchdaysFor — per-league season length', () => {
  it('is (N-1)*2: 38 for a 20-club league, 34 for an 18-club league', () => {
    expect(matchdaysFor(20)).toBe(38);
    expect(matchdaysFor(18)).toBe(34);
    // Every modeled league agrees with its own declared calendar length.
    for (const lid of SIX_LEAGUE_IDS) {
      const meta = loadLeague(`league.${lid}`);
      expect(matchdaysFor(meta.clubs.length)).toBe(meta.calendar.matchdays);
    }
  });
});
