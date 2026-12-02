import { describe, expect, it } from 'vitest';
import { buildDayPlan, dayPart } from './dayPlan.js';
import type { Activity, Member } from './types.js';

const child: Member = { id: 'c', name: 'Kabir', age: 6, persona: 'child' };
const adult: Member = { id: 'p', name: 'Asha', age: 36, persona: 'parent' };
const outdoor = Array.from({ length: 24 }, (_, h) => (h === 15 ? 50 : 250));
const indoor = Array.from({ length: 24 }, () => 40);

const play: Activity = {
  id: 'play',
  memberId: 'c',
  label: 'Play',
  setting: 'outdoor',
  intensity: 'high',
  startHour: 17,
  durationMin: 60,
  flexible: true,
};

describe('dayPart', () => {
  it('splits the day into morning, afternoon and evening', () => {
    expect([dayPart(7), dayPart(13), dayPart(19)]).toEqual(['morning', 'afternoon', 'evening']);
  });
});

describe('buildDayPlan', () => {
  it('suggests a cleaner hour for a flexible outdoor activity', () => {
    const [plan] = buildDayPlan([child], [play], { outdoor, indoor });
    expect(plan?.items[0]?.better?.startHour).toBe(15);
    expect(plan?.items[0]?.better?.savedUg).toBeGreaterThan(0);
  });

  it('never moves a fixed activity', () => {
    const [plan] = buildDayPlan([child], [{ ...play, flexible: false }], { outdoor, indoor });
    expect(plan?.items[0]?.better).toBeNull();
  });

  it('uses indoor air for activities at home', () => {
    const [plan] = buildDayPlan(
      [adult],
      [{ ...play, memberId: 'p', setting: 'home', intensity: 'sedentary' }],
      { outdoor, indoor },
    );
    expect(plan?.items[0]?.massUg).toBeCloseTo(40 * 4.3e-3 * 60);
  });

  it('gives a child and an adult different inhaled mass for the same activity', () => {
    const plans = buildDayPlan([child, adult], [play, { ...play, id: 'p2', memberId: 'p' }], {
      outdoor,
      indoor,
    });
    expect(plans[0]?.totalUg).not.toBeCloseTo(plans[1]?.totalUg ?? 0);
  });

  it("totals each member's activities", () => {
    const plans = buildDayPlan([child], [play, { ...play, id: 'x', startHour: 6 }], {
      outdoor,
      indoor,
    });
    const items = plans[0]?.items ?? [];
    expect(plans[0]?.totalUg).toBeCloseTo(items.reduce((s, i) => s + i.massUg, 0));
  });
});
