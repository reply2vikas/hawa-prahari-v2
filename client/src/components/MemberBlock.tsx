import type { Dispatch } from 'react';
import { isKeyOf } from '../../../shared/keys.js';
import { LIMITS, wholeNumber } from '../../../shared/limits.js';
import type { Activity, Member } from '../../../shared/types.js';
import { newId } from '../ids.js';
import { PERSONA_LABEL } from '../labels.js';
import type { Action } from '../state.js';
import { ActivityRow } from './ActivityRow.js';

interface Props {
  member: Member;
  activities: readonly Activity[];
  canAddActivity: boolean;
  dispatch: Dispatch<Action>;
}

function MemberFields({ member, dispatch }: Pick<Props, 'member' | 'dispatch'>) {
  const update = (patch: Partial<Omit<Member, 'id'>>) => {
    dispatch({ type: 'updateMember', id: member.id, patch });
  };
  const base = `mem-${member.id}`;
  return (
    <div className="row">
      <label htmlFor={`${base}-name`}>Name</label>
      <input
        id={`${base}-name`}
        value={member.name}
        maxLength={24}
        onChange={(e) => {
          update({ name: e.target.value });
        }}
      />
      <label htmlFor={`${base}-age`}>Age</label>
      <input
        id={`${base}-age`}
        type="number"
        min={LIMITS.age.min}
        max={LIMITS.age.max}
        value={member.age}
        onChange={(e) => {
          update({ age: wholeNumber(e.target.value, LIMITS.age) });
        }}
      />
      <label htmlFor={`${base}-persona`}>Who</label>
      <select
        id={`${base}-persona`}
        value={member.persona}
        onChange={(e) => {
          const persona = e.target.value;
          if (isKeyOf(PERSONA_LABEL, persona)) update({ persona });
        }}
      >
        {Object.entries(PERSONA_LABEL).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="secondary"
        aria-label={`Remove ${member.name}`}
        onClick={() => {
          dispatch({ type: 'removeMember', id: member.id });
        }}
      >
        Remove
      </button>
    </div>
  );
}

/** One family member with their activities. */
export function MemberBlock({ member, activities, canAddActivity, dispatch }: Props) {
  return (
    <li className="member">
      <MemberFields member={member} dispatch={dispatch} />
      {activities.map((a) => (
        <ActivityRow key={a.id} activity={a} dispatch={dispatch} />
      ))}
      <button
        type="button"
        className="link"
        disabled={!canAddActivity}
        onClick={() => {
          dispatch({ type: 'addActivity', id: newId('a'), memberId: member.id });
        }}
      >
        + Add an activity for {member.name}
      </button>
    </li>
  );
}
