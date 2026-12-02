import type { Household } from '../../shared/analyse.js';
import type { RoutineDraftData } from '../../shared/apiSchemas.js';
import type { IndoorSourceId } from '../../shared/assumptions.js';
import type { RoomAssumptions } from '../../shared/indoor.js';
import { clamp, fitDuration, LIMITS } from '../../shared/limits.js';
import { SAMPLES, type Place } from '../../shared/samples.js';
import type { Commute } from '../../shared/transport.js';
import type { Activity, Member } from '../../shared/types.js';

export interface State {
  place: Place | null;
  household: Household;
  sampleId: string | null;
}

export type Action =
  | { type: 'loadSample'; id: string }
  | { type: 'setPlace'; place: Place }
  | { type: 'updateMember'; id: string; patch: Partial<Omit<Member, 'id'>> }
  | { type: 'addMember'; id: string }
  | { type: 'removeMember'; id: string }
  | { type: 'updateActivity'; id: string; patch: Partial<Omit<Activity, 'id'>> }
  | { type: 'addActivity'; id: string; memberId: string }
  | { type: 'removeActivity'; id: string }
  | { type: 'setRoom'; patch: Partial<RoomAssumptions> }
  | { type: 'toggleSource'; source: IndoorSourceId; hour: number }
  | { type: 'setPurifierWhenShut'; value: boolean }
  | { type: 'setCommute'; patch: Partial<Commute> }
  | { type: 'applyDraft'; draft: RoutineDraftData; idPrefix: string };

const first = SAMPLES[0];
if (!first) throw new Error('No sample households defined');

export const initialState: State = {
  place: first.place,
  household: first.household,
  sampleId: first.id,
};

/**
 * Convert a Gemini draft (already validated) into household members and activities. Ids derive
 * from `idPrefix`, which the caller generates, so the conversion is deterministic.
 */
export function draftToHousehold(
  draft: RoutineDraftData,
  base: Household,
  idPrefix: string,
): Household {
  const members = draft.members.map((m, i) => ({ ...m, id: `${idPrefix}-m${String(i)}` }));
  const activities = draft.activities.flatMap((a, i) => {
    const member = members[a.memberIndex];
    if (!member) return [];
    const activity: Activity = {
      id: `${idPrefix}-a${String(i)}`,
      memberId: member.id,
      label: a.label,
      setting: a.setting,
      intensity: a.intensity,
      startHour: a.startHour,
      durationMin: fitDuration(a.startHour, a.durationMin),
      flexible: a.flexible,
    };
    return [activity];
  });
  return { ...base, members, activities, commute: draft.commute ?? base.commute };
}

function withHousehold(state: State, household: Household): State {
  return { ...state, household, sampleId: null };
}

function memberActions(state: State, action: Action): State | null {
  const h = state.household;
  switch (action.type) {
    case 'updateMember':
      return withHousehold(state, {
        ...h,
        members: h.members.map((m) => (m.id === action.id ? { ...m, ...action.patch } : m)),
      });
    case 'addMember':
      if (h.members.length >= LIMITS.members) return state;
      return withHousehold(state, {
        ...h,
        members: [
          ...h.members,
          { id: action.id, name: 'New member', age: 30, persona: 'commuter' },
        ],
      });
    case 'removeMember':
      return withHousehold(state, {
        ...h,
        members: h.members.filter((m) => m.id !== action.id),
        activities: h.activities.filter((a) => a.memberId !== action.id),
      });
    default:
      return null;
  }
}

/** Keep an edited activity inside the plan day, so no minutes are silently left uncosted. */
function fitActivity(activity: Activity): Activity {
  return { ...activity, durationMin: fitDuration(activity.startHour, activity.durationMin) };
}

function activityActions(state: State, action: Action): State | null {
  const h = state.household;
  switch (action.type) {
    case 'updateActivity':
      return withHousehold(state, {
        ...h,
        activities: h.activities.map((a) =>
          a.id === action.id ? fitActivity({ ...a, ...action.patch }) : a,
        ),
      });
    case 'addActivity': {
      if (h.activities.length >= LIMITS.activities) return state;
      const activity: Activity = {
        id: action.id,
        memberId: action.memberId,
        label: 'Walk',
        setting: 'outdoor',
        intensity: 'moderate',
        startHour: 7,
        durationMin: 30,
        flexible: true,
      };
      return withHousehold(state, { ...h, activities: [...h.activities, activity] });
    }
    case 'removeActivity':
      return withHousehold(state, {
        ...h,
        activities: h.activities.filter((a) => a.id !== action.id),
      });
    default:
      return null;
  }
}

function boundedRoom(room: RoomAssumptions): RoomAssumptions {
  const { roomVolumeM3: v, purifierCadr: c } = LIMITS;
  return {
    ...room,
    volumeM3: clamp(room.volumeM3, v.min, v.max),
    purifierCadr: clamp(room.purifierCadr, c.min, c.max),
  };
}

function homeActions(state: State, action: Action): State | null {
  const h = state.household;
  switch (action.type) {
    case 'setRoom':
      return withHousehold(state, { ...h, room: boundedRoom({ ...h.room, ...action.patch }) });
    case 'toggleSource': {
      const exists = h.sources.some((s) => s.source === action.source && s.hour === action.hour);
      const sources = exists
        ? h.sources.filter((s) => !(s.source === action.source && s.hour === action.hour))
        : [...h.sources, { source: action.source, hour: action.hour }];
      return withHousehold(state, { ...h, sources });
    }
    case 'setPurifierWhenShut':
      return withHousehold(state, { ...h, purifierWhenShut: action.value });
    case 'setCommute':
      return withHousehold(state, { ...h, commute: { ...h.commute, ...action.patch } });
    default:
      return null;
  }
}

export function reducer(state: State, action: Action): State {
  if (action.type === 'loadSample') {
    const sample = SAMPLES.find((s) => s.id === action.id);
    return sample
      ? { place: sample.place, household: sample.household, sampleId: sample.id }
      : state;
  }
  if (action.type === 'setPlace') return { ...state, place: action.place };
  if (action.type === 'applyDraft')
    return withHousehold(state, draftToHousehold(action.draft, state.household, action.idPrefix));
  return (
    memberActions(state, action) ??
    activityActions(state, action) ??
    homeActions(state, action) ??
    state
  );
}
