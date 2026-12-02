import { dayPart, type DayPart, type MemberPlan } from '../../../shared/dayPlan.js';
import { hourLabel, PERSONA_LABEL, SETTING_LABEL } from '../labels.js';

const PARTS: readonly { id: DayPart; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
];

const ug = (v: number): string => `${Math.round(v).toLocaleString('en-IN')} µg`;

function MemberCard({ plan }: { plan: MemberPlan }) {
  return (
    <article className="member-plan" aria-labelledby={`plan-${plan.member.id}`}>
      <h3 id={`plan-${plan.member.id}`}>
        {plan.member.name}{' '}
        <span className="muted small">
          ({PERSONA_LABEL[plan.member.persona]}, {plan.member.age})
        </span>
      </h3>
      <p className="small">
        Estimated PM2.5 breathed in during these activities: <strong>{ug(plan.totalUg)}</strong>
      </p>
      {PARTS.map((part) => {
        const items = plan.items.filter((i) => dayPart(i.activity.startHour) === part.id);
        if (items.length === 0) return null;
        return (
          <div key={part.id}>
            <h4>{part.label}</h4>
            <ul>
              {items.map((i) => (
                <li key={i.activity.id}>
                  {hourLabel(i.activity.startHour)} {i.activity.label} (
                  {SETTING_LABEL[i.activity.setting].toLowerCase()}, {i.activity.durationMin} min):{' '}
                  {ug(i.massUg)}
                  {i.better && (
                    <p className="suggestion">
                      Move to <strong>{hourLabel(i.better.startHour)}</strong> to breathe{' '}
                      {ug(i.better.savedUg)} less.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </article>
  );
}

export function DayPlan({ plans }: { plans: readonly MemberPlan[] }) {
  return (
    <section aria-labelledby="plan-heading" className="card">
      <h2 id="plan-heading">4. Your day, person by person</h2>
      <p className="muted small">
        Inhaled mass = air concentration × breathing rate for the person&apos;s age and effort (US
        EPA Exposure Factors Handbook) × time. It is the amount breathed in, not a medical dose.
        Outdoor and vehicle activities use the hourly forecast; home activities use the indoor
        model.
      </p>
      <div className="grid">
        {plans.map((p) => (
          <MemberCard key={p.member.id} plan={p} />
        ))}
      </div>
    </section>
  );
}
