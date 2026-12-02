import { DEFAULT_ROOM } from './assumptions.js';
import type { Household } from './analyse.js';
import type { Activity } from './types.js';

export interface Place {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

export interface SampleHousehold {
  id: string;
  title: string;
  place: Place;
  household: Household;
}

type ActivityRow = [
  string,
  string,
  Activity['setting'],
  Activity['intensity'],
  number,
  number,
  boolean,
];

function activities(rows: readonly ActivityRow[]): Activity[] {
  return rows.map(([memberId, label, setting, intensity, startHour, durationMin, flexible], i) => ({
    id: `${memberId}-a${i}`,
    memberId,
    label,
    setting,
    intensity,
    startHour,
    durationMin,
    flexible,
  }));
}

/** Four ready-made households so an evaluator can try Hawa Prahari in two minutes. Air data stays live. */
export const SAMPLES: readonly SampleHousehold[] = [
  {
    id: 'delhi-family',
    title: 'Delhi family: parent, child of 6, grandparent',
    place: { name: 'New Delhi', region: 'Delhi', latitude: 28.6139, longitude: 77.209 },
    household: {
      members: [
        { id: 'm1', name: 'Asha', age: 36, persona: 'parent' },
        { id: 'm2', name: 'Kabir', age: 6, persona: 'child' },
        { id: 'm3', name: 'Dadi', age: 68, persona: 'senior' },
      ],
      activities: activities([
        ['m2', 'Walk to school', 'outdoor', 'moderate', 7, 20, false],
        ['m2', 'Play in the park', 'outdoor', 'high', 17, 60, true],
        ['m2', 'Homework at home', 'home', 'sedentary', 18, 120, false],
        ['m3', 'Morning walk', 'outdoor', 'moderate', 6, 45, true],
        ['m3', 'At home', 'home', 'sedentary', 9, 480, false],
        ['m1', 'Drive to office', 'transit', 'sedentary', 9, 45, false],
        ['m1', 'Evening at home', 'home', 'light', 19, 180, false],
      ]),
      room: { ...DEFAULT_ROOM },
      sources: [
        { source: 'cooking', hour: 8 },
        { source: 'cooking', hour: 19 },
        { source: 'incense', hour: 7 },
      ],
      purifierWhenShut: false,
      commute: { mode: 'car', oneWayKm: 12, daysPerWeek: 5 },
    },
  },
  {
    id: 'mumbai-commuter',
    title: 'Mumbai commuter on a two-wheeler',
    place: { name: 'Mumbai', region: 'Maharashtra', latitude: 19.076, longitude: 72.8777 },
    household: {
      members: [{ id: 'm1', name: 'Rohan', age: 29, persona: 'commuter' }],
      activities: activities([
        ['m1', 'Ride to work', 'transit', 'light', 8, 50, false],
        ['m1', 'Evening run', 'outdoor', 'high', 19, 40, true],
        ['m1', 'At home', 'home', 'sedentary', 20, 180, false],
      ]),
      room: { ...DEFAULT_ROOM, volumeM3: 30 },
      sources: [{ source: 'coil', hour: 21 }],
      purifierWhenShut: false,
      commute: { mode: 'twoWheeler', oneWayKm: 15, daysPerWeek: 6 },
    },
  },
  {
    id: 'lucknow-seniors',
    title: 'Lucknow senior couple with a purifier',
    place: { name: 'Lucknow', region: 'Uttar Pradesh', latitude: 26.8467, longitude: 80.9462 },
    household: {
      members: [
        { id: 'm1', name: 'Ramesh', age: 72, persona: 'senior' },
        { id: 'm2', name: 'Kamla', age: 67, persona: 'senior' },
      ],
      activities: activities([
        ['m1', 'Morning walk', 'outdoor', 'moderate', 6, 40, true],
        ['m2', 'Temple visit', 'outdoor', 'light', 7, 60, true],
        ['m1', 'At home', 'home', 'sedentary', 10, 480, false],
        ['m2', 'At home', 'home', 'light', 10, 480, false],
      ]),
      room: { ...DEFAULT_ROOM, purifierCadr: 250 },
      sources: [
        { source: 'incense', hour: 7 },
        { source: 'cooking', hour: 12 },
      ],
      purifierWhenShut: true,
      commute: { mode: 'auto', oneWayKm: 4, daysPerWeek: 3 },
    },
  },
  {
    id: 'bengaluru-student',
    title: 'Bengaluru student who plays cricket',
    place: { name: 'Bengaluru', region: 'Karnataka', latitude: 12.9716, longitude: 77.5946 },
    household: {
      members: [{ id: 'm1', name: 'Meera', age: 20, persona: 'student' }],
      activities: activities([
        ['m1', 'Bus to college', 'transit', 'sedentary', 8, 40, false],
        ['m1', 'Cricket practice', 'outdoor', 'high', 7, 90, true],
        ['m1', 'Study at home', 'home', 'sedentary', 19, 180, false],
      ]),
      room: { ...DEFAULT_ROOM, volumeM3: 36 },
      sources: [{ source: 'cooking', hour: 20 }],
      purifierWhenShut: false,
      commute: { mode: 'bus', oneWayKm: 9, daysPerWeek: 5 },
    },
  },
];
