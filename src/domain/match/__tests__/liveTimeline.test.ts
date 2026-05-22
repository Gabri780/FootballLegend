import Prando from 'prando';
import { buildLiveTimeline } from '../liveTimeline';
import type { BracketTieV2T, PlayerLineV1T } from '../../../persistence/schema';
import type { LiveBeat } from '../liveBeat';

/**
 * 05-01 Task 2 (CD-01 / CD-06) — the pure CAR-04 texture engine.
 */

function tie(homeGoals: number, awayGoals: number): BracketTieV2T {
  const advancerId = homeGoals >= awayGoals ? 'club.player' : 'club.opp';
  return { homeId: 'club.player', awayId: 'club.opp', homeGoals, awayGoals, advancerId };
}

function line(goals: number, assists = 0, rating = 7.0): PlayerLineV1T {
  return { playerId: 'p1', clubId: 'club.player', minutes: 90, goals, assists, rating };
}

const CTX = (l: PlayerLineV1T) => ({
  teamId: 'club.player',
  competitionKey: 'continental.s4',
  round: 'R16',
  line: l,
});

function build(homeGoals: number, awayGoals: number, l: PlayerLineV1T, seed = 'seed') {
  return buildLiveTimeline(tie(homeGoals, awayGoals), CTX(l), new Prando(seed));
}

function goalBeats(beats: LiveBeat[]): LiveBeat[] {
  return beats.filter(
    (b) => b.kind === 'player-goal' || b.kind === 'teammate-goal' || b.kind === 'goal-conceded',
  );
}

describe('buildLiveTimeline (CD-01)', () => {
  it('emits between 8 and 15 beats inclusive for any scoreline (1000-scoreline fuzz)', () => {
    for (let i = 0; i < 1000; i++) {
      const hg = i % 6;
      const ag = (i * 3) % 5;
      const t = build(hg, ag, line(Math.min(1, hg)), `fuzz-${i}`);
      expect(t.beats.length).toBeGreaterThanOrEqual(8);
      expect(t.beats.length).toBeLessThanOrEqual(15);
    }
  });

  it('the number of goal beats exactly equals homeGoals + awayGoals', () => {
    for (let i = 0; i < 200; i++) {
      const hg = i % 5;
      const ag = (i * 2) % 4;
      const t = build(hg, ag, line(Math.min(1, hg)), `g-${i}`);
      expect(goalBeats(t.beats).length).toBe(hg + ag);
    }
  });

  it('minutes are ascending across the ordered beat list', () => {
    const t = build(3, 2, line(2), 'asc');
    for (let i = 1; i < t.beats.length; i++) {
      expect(t.beats[i].minute).toBeGreaterThanOrEqual(t.beats[i - 1].minute);
    }
  });

  it('goal beats carry distinct minutes in [1,90]', () => {
    const t = build(4, 3, line(1), 'minutes');
    const gMinutes = goalBeats(t.beats).map((b) => b.minute);
    expect(new Set(gMinutes).size).toBe(gMinutes.length);
    for (const m of gMinutes) {
      expect(m).toBeGreaterThanOrEqual(1);
      expect(m).toBeLessThanOrEqual(90);
    }
  });

  it('the last beat is always final-whistle', () => {
    for (let i = 0; i < 100; i++) {
      const t = build(i % 4, (i + 1) % 3, line(0), `fw-${i}`);
      expect(t.beats[t.beats.length - 1].kind).toBe('final-whistle');
    }
  });

  it('beat count N >= goalBeats + 2 always (guaranteed texture)', () => {
    for (let i = 0; i < 200; i++) {
      const hg = i % 6;
      const ag = i % 4;
      const t = build(hg, ag, line(0), `tex-${i}`);
      expect(t.beats.length).toBeGreaterThanOrEqual(hg + ag + 2);
    }
  });

  it('player-goal beat count never exceeds the team goals or line.goals', () => {
    for (let i = 0; i < 200; i++) {
      const hg = (i % 5) + 1;
      const lineGoals = i % 3;
      const t = build(hg, 0, line(lineGoals), `pg-${i}`);
      const playerGoals = t.beats.filter((b) => b.kind === 'player-goal').length;
      expect(playerGoals).toBeLessThanOrEqual(lineGoals);
      expect(playerGoals).toBeLessThanOrEqual(hg);
    }
  });

  it('identical (tie, line, seed) -> identical timeline (deterministic)', () => {
    const a = build(2, 1, line(1, 1, 7.2), 'det');
    const b = build(2, 1, line(1, 1, 7.2), 'det');
    expect(a).toEqual(b);
  });

  it('drawnKO is true exactly when the scoreline is level', () => {
    expect(build(1, 1, line(0), 'd').drawnKO).toBe(true);
    expect(build(2, 0, line(0), 'd').drawnKO).toBe(false);
  });

  it('no beat kind except player-penalty carries a needsInput field (CD-06 guard)', () => {
    const t = build(2, 1, line(1), 'guard');
    for (const beat of t.beats) {
      // The union: only LivePenaltyBeat has needsInput. buildLiveTimeline never
      // emits a player-penalty beat (the shootout chooser is wired in 05-03), so
      // NO beat here carries the marker.
      expect('needsInput' in beat).toBe(false);
      expect(beat.kind).not.toBe('player-penalty');
    }
  });

  it('embeds the synthesized line and reads (never recomputes) the tie scoreline', () => {
    const l = line(1, 1, 7.4);
    const t = build(3, 2, l, 'embed');
    expect(t.line).toEqual(l);
    expect(t.tie.homeGoals).toBe(3);
    expect(t.tie.awayGoals).toBe(2);
  });
});
