import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  validateContent,
  corpusSummary,
  MIN_EVENTS,
  type ValidationError,
} from '../../tools/content-validate/validate';
import { loadEvents } from '../../tools/content-validate/loadEvents';
import { EventDef, type EventDefT } from '@/domain/events/eventDef';
import { runLifeBeat } from '@/domain/events/engine';
import { applyEffects } from '@/domain/events/apply';
import { generatePartner } from '@/domain/life/relationships/partner';
import { Rng } from '@/domain/rng';
import type { LifeStateV3T, PlayerV1T, WorldStateV2T, PartnerV3T } from '@/persistence/schema';

/**
 * 03-07 Task 1 — the validate CLI gate + the family/children FIRING proof.
 *
 * The CLI is the SC5 safety net (a non-engineer's malformed event is caught in CI,
 * not by a player). These tests prove each failure CLASS via tiny on-disk fixtures,
 * prove the shipped corpus PASSES, and — crucially — prove the content-only
 * relationship events actually TRIGGER over a multi-year headless sweep (the "events
 * that parse but never fire" gap).
 */

const LOCALES_EVENTS_PATH = join('src', 'i18n', 'locales', 'en', 'events.json');

/** Write a one-system fixture corpus to a temp dir; returns the eventsRoot. */
function writeFixture(events: Record<string, unknown[]>): string {
  const root = mkdtempSync(join(tmpdir(), 'fl-content-'));
  for (const [system, arr] of Object.entries(events)) {
    const dir = join(root, system);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'fixture.json'), JSON.stringify(arr), 'utf-8');
  }
  return root;
}

/** A locale fixture file with exactly the keys the fixture events reference. */
function writeLocale(tree: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), 'fl-locale-'));
  const path = join(root, 'events.json');
  writeFileSync(path, JSON.stringify(tree), 'utf-8');
  return path;
}

const cleanups: string[] = [];
afterEach(() => {
  for (const p of cleanups.splice(0)) {
    try {
      rmSync(p, { recursive: true, force: true });
    } catch {
      /* best-effort */
    }
  }
});

function kinds(errs: ValidationError[]): string[] {
  return errs.map((e) => e.kind);
}

describe('validate CLI — failure modes (SC5 safety)', () => {
  it('FAILS a malformed event with an unknown effect op (frozen allow-list)', () => {
    const root = writeFixture({
      money: [
        {
          id: 'evt.money.bad',
          systemId: 'money',
          severity: 'minor',
          when: [],
          bodyKey: 'events:money.bad',
          variantCount: 1,
          choices: [{ labelKey: 'events:money.bad.choice', effects: [{ op: 'definitely_not_a_verb' }] }],
        },
      ],
    });
    const locale = writeLocale({ money: { bad: { '1': 'b', choice: 'c' } } });
    cleanups.push(root, locale);
    const errs = validateContent({ eventsRoot: root, localesPath: locale, skipCountCheck: true });
    expect(kinds(errs)).toContain('zod');
  });

  it('FAILS an event referencing a bodyKey absent from the events locale (INFRA-03)', () => {
    const root = writeFixture({
      money: [
        {
          id: 'evt.money.missingbody',
          systemId: 'money',
          severity: 'minor',
          when: [],
          bodyKey: 'events:money.does_not_exist',
          variantCount: 1,
          choices: [{ labelKey: 'events:money.ok.choice', effects: [] }],
        },
      ],
    });
    const locale = writeLocale({ money: { ok: { choice: 'c' } } });
    cleanups.push(root, locale);
    const errs = validateContent({ eventsRoot: root, localesPath: locale, skipCountCheck: true });
    expect(kinds(errs)).toContain('locale_key');
  });

  it('FAILS an event with variantCount 4 but only 2 variant keys present', () => {
    const root = writeFixture({
      image: [
        {
          id: 'evt.image.variants',
          systemId: 'image',
          severity: 'minor',
          when: [],
          bodyKey: 'events:image.variants',
          variantCount: 4,
          choices: [{ labelKey: 'events:image.variants.choice', effects: [] }],
        },
      ],
    });
    // Only .1 and .2 present — .3 and .4 missing.
    const locale = writeLocale({
      image: { variants: { '1': 'a', '2': 'b', choice: 'c' } },
    });
    cleanups.push(root, locale);
    const errs = validateContent({ eventsRoot: root, localesPath: locale, skipCountCheck: true });
    expect(kinds(errs)).toContain('locale_key');
    // Specifically the .3 and .4 keys are flagged.
    expect(errs.some((e) => e.message.includes('.3'))).toBe(true);
    expect(errs.some((e) => e.message.includes('.4'))).toBe(true);
  });

  it('FAILS an event scheduling a non-existent event id (INFRA-04)', () => {
    const root = writeFixture({
      relationships: [
        {
          id: 'evt.relationships.starter',
          systemId: 'relationships',
          severity: 'minor',
          when: [],
          bodyKey: 'events:relationships.starter',
          variantCount: 1,
          choices: [
            {
              labelKey: 'events:relationships.starter.choice',
              effects: [{ op: 'schedule_event', eventId: 'evt.relationships.ghost', inBeats: 3 }],
            },
          ],
        },
      ],
    });
    const locale = writeLocale({
      relationships: { starter: { '1': 'a', choice: 'c' } },
    });
    cleanups.push(root, locale);
    const errs = validateContent({ eventsRoot: root, localesPath: locale, skipCountCheck: true });
    expect(kinds(errs)).toContain('entity_id');
  });

  it('PASSES a single fully-valid event', () => {
    const root = writeFixture({
      money: [
        {
          id: 'evt.money.windfall',
          systemId: 'money',
          severity: 'minor',
          when: [],
          bodyKey: 'events:money.windfall',
          variantCount: 2,
          choices: [
            {
              labelKey: 'events:money.windfall.choice',
              effects: [{ op: 'modify', stat: 'netWorth', delta: 100, narrateKey: 'events:money.windfall.narrate' }],
            },
          ],
        },
      ],
    });
    const locale = writeLocale({
      money: { windfall: { '1': 'a', '2': 'b', choice: 'c', narrate: 'n' } },
    });
    cleanups.push(root, locale);
    const errs = validateContent({ eventsRoot: root, localesPath: locale, skipCountCheck: true });
    expect(errs).toEqual([]);
  });
});

describe('validate CLI — the shipped corpus (D-09)', () => {
  it('the whole shipped corpus PASSES validation (Zod + locale keys + ids + sweep)', () => {
    const errs = validateContent();
    if (errs.length > 0) {
      // Surface the failures clearly when this goes red.
      console.error(errs.map((e) => `[${e.kind}] ${e.message}`).join('\n'));
    }
    expect(errs).toEqual([]);
  });

  it('ships >= 150 events spanning all four systems (D-09 mechanic coverage)', () => {
    const summary = corpusSummary();
    expect(summary.total).toBeGreaterThanOrEqual(MIN_EVENTS);
    expect(summary.bySystem.relationships).toBeGreaterThan(0);
    expect(summary.bySystem.money).toBeGreaterThan(0);
    expect(summary.bySystem.image).toBeGreaterThan(0);
    expect(summary.bySystem.health).toBeGreaterThan(0);
  });
});

/**
 * The FIRING proof — drives runLifeBeat headlessly over a multi-year sweep with the
 * SHIPPED corpus and a partner who `wantsChildren=true`, asserting that family
 * (LIFE-REL-05) and children (LIFE-REL-03) events actually FIRE (not merely parse).
 */
describe('content firing — family + children events trigger over a multi-year sweep', () => {
  function loadCorpus(): EventDefT[] {
    return loadEvents().map(({ raw }) => EventDef.parse(raw));
  }

  function partnerWantsChildren(seed: string): PartnerV3T {
    // Generate procedurally, then force wantsChildren so the LIFE-REL-03 gate opens.
    const p = generatePartner(new Rng(seed).lifeRoll);
    return { ...p, wantsChildren: true, affection: 90, loyalty: 90 };
  }

  function baseLife(seed: string): LifeStateV3T {
    return {
      relationships: {
        partner: partnerWantsChildren(seed),
        children: [],
        family: {},
      },
      money: { netWorth: 5_000_000, weeklyWage: 80_000, assets: [], investments: [], sponsors: [] },
      image: { reputation: 60 },
      health: {
        injury: null,
        mental: 75,
        lifestyle: { diet: 'normal', training: 'normal' },
        proneness: 0.1,
      },
      arcs: {},
      flags: { married: true },
      beatIndex: 0,
    };
  }

  it('fires >= 1 family event (LIFE-REL-05) AND >= 1 children event (LIFE-REL-03)', () => {
    const defs = loadCorpus();
    // Family + children are authored under the relationships system. A family event's
    // id is namespaced evt.relationships.family_*; a children event evt.relationships.children_*.
    const isFamily = (id: string) => id.startsWith('evt.relationships.family');
    const isChild = (id: string) => id.startsWith('evt.relationships.children');
    expect(defs.some((d) => isFamily(d.id))).toBe(true);
    expect(defs.some((d) => isChild(d.id))).toBe(true);

    let firedFamily = false;
    let firedChild = false;

    // Sweep multiple seeds × ~30 beats each (a multi-year career: ~10 beats/season).
    for (const seedNo of [1, 2, 3, 4, 5]) {
      const seed = `firing-seed-${seedNo}`;
      let life = baseLife(seed);
      // The user-player ages across the sweep so age-gated family milestones open.
      let age = 24;
      const rng = new Rng(seed);
      const world = {} as unknown as WorldStateV2T;

      for (let beat = 0; beat < 30; beat++) {
        const player = { age, positionId: 'ST', minutesPlayed: 0 } as unknown as PlayerV1T;
        const result = runLifeBeat(life, player, world, rng, defs);
        life = result.life;
        // Record firings (both auto-resolved minors and surfaced majors count as "fired").
        for (const f of result.firedEvents) {
          if (isFamily(f.eventId)) firedFamily = true;
          if (isChild(f.eventId)) firedChild = true;
        }
        // Auto-apply any MAJOR interrupt's first choice so children-grant arcs progress
        // (the headless harness has no player; the first choice is the canonical path).
        for (const interrupt of result.interrupts) {
          const res = applyEffects(life, interrupt.def.choices[0].effects, rng.lifeRoll, {
            beatIndex: life.beatIndex,
          });
          life = res.life;
        }
        if (beat % 10 === 9) age++; // ~one year per 10 beats
      }
      if (firedFamily && firedChild) break;
    }

    expect(firedFamily).toBe(true);
    expect(firedChild).toBe(true);
  });
});
