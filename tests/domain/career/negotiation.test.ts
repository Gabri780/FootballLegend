import Prando from 'prando';
import { resolveCounter, type CounterOffer } from '@/domain/career/negotiation';
import type { TransferOffer } from '@/domain/entities';

/**
 * D-05 — single counter-offer resolution. resolveCounter(offer, counter, rng)
 * returns yes|no deterministically; an over-ambitious counter is more likely
 * rejected. Consumes ONLY rng.negotiate.
 */

function makeOffer(over: Partial<TransferOffer> = {}): TransferOffer {
  return {
    id: 'offer1',
    clubId: 'club.eng.LON',
    leagueId: 'ENG',
    kind: 'transfer',
    fee: 60_000_000,
    wage: 120_000,
    length: 4,
    signingBonus: 2_000_000,
    releaseClause: null,
    performanceClauses: [],
    clauseTriggered: false,
    ...over,
  };
}

describe('resolveCounter (D-05 single counter)', () => {
  it('is deterministic for a fixed seed', () => {
    const offer = makeOffer();
    const counter: CounterOffer = { wage: 140_000, length: 4 };
    const a = resolveCounter(offer, counter, new Prando('seed:negotiate'));
    const b = resolveCounter(offer, counter, new Prando('seed:negotiate'));
    expect(a.accepted).toBe(b.accepted);
    expect(a.finalOffer.wage).toBe(b.finalOffer.wage);
  });

  it('accepts a modest counter (close to the base wage)', () => {
    const offer = makeOffer({ wage: 120_000 });
    // A 5% bump is modest — should be accepted across most seeds.
    const counter: CounterOffer = { wage: 126_000, length: 4 };
    const accepts = countAccepts(offer, counter, 50);
    expect(accepts).toBeGreaterThan(40);
  });

  it('an over-ambitious counter is more likely rejected than a modest one', () => {
    const offer = makeOffer({ wage: 120_000 });
    const modest = countAccepts(offer, { wage: 126_000, length: 4 }, 50);
    const greedy = countAccepts(offer, { wage: 400_000, length: 4 }, 50);
    expect(greedy).toBeLessThan(modest);
  });

  it('when accepted, the final offer carries the countered wage', () => {
    const offer = makeOffer({ wage: 120_000 });
    const counter: CounterOffer = { wage: 130_000, length: 5 };
    // Find a seed where it accepts (modest counter accepts on most seeds).
    const r = resolveCounter(offer, counter, new Prando('accept-seed:negotiate'));
    if (r.accepted) {
      expect(r.finalOffer.wage).toBe(130_000);
      expect(r.finalOffer.length).toBe(5);
    } else {
      // When rejected the original offer stands unchanged.
      expect(r.finalOffer.wage).toBe(120_000);
    }
  });

  it('when rejected, the final offer is the ORIGINAL (the club holds firm)', () => {
    const offer = makeOffer({ wage: 120_000 });
    // A wildly greedy counter is rejected on virtually all seeds.
    const r = resolveCounter(offer, { wage: 900_000, length: 6 }, new Prando('x:negotiate'));
    expect(r.accepted).toBe(false);
    expect(r.finalOffer.wage).toBe(120_000);
  });

  it('consumes only the passed rng (no Math.random in the source)', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../../../src/domain/career/negotiation.ts'),
      'utf8',
    ) as string;
    expect(/Math\.random\s*\(/.test(src)).toBe(false);
    expect(/Date\.now\s*\(/.test(src)).toBe(false);
  });
});

function countAccepts(offer: TransferOffer, counter: CounterOffer, n: number): number {
  let accepts = 0;
  for (let i = 0; i < n; i++) {
    const r = resolveCounter(offer, counter, new Prando(`seed-${i}:negotiate`));
    if (r.accepted) accepts++;
  }
  return accepts;
}
