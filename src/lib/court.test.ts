import { describe, expect, it } from 'vitest';
import { addWeirdInput, applyVerdict, createCourt, runScenario, stateSummary } from './court';

describe('morning bug court', () => {
  it('is deterministic for the same seed', () => {
    expect(createCourt('morning-ryo', 2)).toEqual(createCourt('morning-ryo', 2));
  });

  it('changes important actors across different seeds', () => {
    const a = createCourt('morning-ryo', 1);
    const b = createCourt('another-morning', 1);
    expect([a.accuser.name, a.accused.name, a.witness.name, a.title].join('|')).not.toEqual(
      [b.accuser.name, b.accused.name, b.witness.name, b.title].join('|'),
    );
  });

  it('never makes accuser, accused, and witness duplicate', () => {
    for (const seed of ['a', 'b', 'c', 'morning-ryo']) {
      const court = createCourt(seed, 3);
      const ids = new Set([court.accuser.id, court.accused.id, court.witness.id]);
      expect(ids.size).toBe(3);
      expect(new Set(court.testimonies.map((t) => t.id)).size).toBe(court.testimonies.length);
    }
  });

  it('sanitizes weird input into quarantined memory', () => {
    const court = addWeirdInput(createCourt('x'), '<svg onload=alert(1)> DROP TABLE court; 𓂀');
    expect(court.quarantined[0]).not.toContain('<');
    expect(court.actualHistory.at(-1)).toContain('svg event=alert');
  });

  it('verdict changes second layer state', () => {
    const court = applyVerdict(createCourt('morning-ryo'), 'listen');
    expect(court.verdict).toBe('listen');
    expect(court.log.at(-1)).toContain('remember');
  });

  it('scenario summary exposes inspectable evidence', () => {
    const summary = stateSummary(runScenario('morning-ryo', 2, 'repair', 'hello'));
    expect(summary.testimonyCount).toBe(6);
    expect(summary.quarantined).toEqual(['hello']);
  });
});
