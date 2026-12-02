import { useMemo, type Dispatch } from 'react';
import { LIMITS } from '../../../shared/limits.js';
import type { Activity, Member } from '../../../shared/types.js';
import { newId } from '../ids.js';
import type { Action } from '../state.js';
import { MemberBlock } from './MemberBlock.js';

interface Props {
  members: readonly Member[];
  activities: readonly Activity[];
  dispatch: Dispatch<Action>;
}

/** Group activities by member once per change, instead of filtering the list per member. */
function byMember(activities: readonly Activity[]): ReadonlyMap<string, Activity[]> {
  const groups = new Map<string, Activity[]>();
  for (const activity of activities) {
    const list = groups.get(activity.memberId) ?? [];
    list.push(activity);
    groups.set(activity.memberId, list);
  }
  return groups;
}

const NO_ACTIVITIES: readonly Activity[] = [];

/** Hand editor for the household; limits match the AI reader's schema. */
export function HouseholdEditor({ members, activities, dispatch }: Props) {
  const grouped = useMemo(() => byMember(activities), [activities]);
  const canAddActivity = activities.length < LIMITS.activities;
  return (
    <details className="editor">
      <summary>Edit household and activities by hand</summary>
      <ul className="members">
        {members.map((m) => (
          <MemberBlock
            key={m.id}
            member={m}
            activities={grouped.get(m.id) ?? NO_ACTIVITIES}
            canAddActivity={canAddActivity}
            dispatch={dispatch}
          />
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'addMember', id: newId('m') });
        }}
        disabled={members.length >= LIMITS.members}
      >
        + Add a family member
      </button>
      <p className="small muted">
        Up to {LIMITS.members} members and {LIMITS.activities} activities.
      </p>
    </details>
  );
}
