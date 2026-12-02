import { useState } from 'react';
import type { ExplainResponse } from '../../../shared/apiSchemas.js';
import { renderWithFacts } from '../../../shared/format.js';
import type { Area, Recommendation } from '../../../shared/recommendations.js';
import type { Fact } from '../../../shared/types.js';
import { explainPlan } from '../api.js';
import type { AuditFn } from './Governance.js';

interface Props {
  recommendations: readonly Recommendation[];
  facts: readonly Fact[];
  onAudit: AuditFn;
}

const AREAS: readonly { id: Area; label: string }[] = [
  { id: 'routine', label: 'Low-emission daily routine' },
  { id: 'indoor', label: 'Indoor air' },
  { id: 'alternative', label: 'Sustainable alternatives and their impact' },
];

type Language = 'en' | 'hi';
type Explained = ExplainResponse & { key: string; language: Language };

function useExplain({ recommendations, facts, onAudit }: Props) {
  const [result, setResult] = useState<Explained | null>(null);
  const [status, setStatus] = useState('');
  const key = recommendations.map((r) => r.template).join('|');
  const run = async (language: Language) => {
    setStatus('Asking Gemini to explain…');
    try {
      const response = await explainPlan({
        language,
        facts: facts.map(({ id, label, value, unit, kind }) => ({ id, label, value, unit, kind })),
        recommendations: recommendations.map(({ id, area, template, factIds }) => ({
          id,
          area,
          template,
          factIds,
        })),
      });
      setResult({ ...response, key, language });
      const used = response.items.filter((i) => i.source === 'gemini').length;
      setStatus(
        response.model
          ? `Explained by ${response.model}.`
          : 'AI unavailable; showing the built-in wording.',
      );
      onAudit({
        action: `Explain plan (${language})`,
        model: response.model,
        outcome: `${used} of ${response.items.length} passed the number check`,
      });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reach the explainer.');
    }
  };
  return { current: result?.key === key ? result : null, status, run };
}

function RecItem({
  rec,
  facts,
  explained,
}: {
  rec: Recommendation;
  facts: readonly Fact[];
  explained: Explained | null;
}) {
  const item = explained?.items.find((i) => i.id === rec.id);
  const byAi = item?.source === 'gemini';
  return (
    <li lang={byAi && explained?.language === 'hi' ? 'hi' : undefined}>
      {renderWithFacts(item?.text ?? rec.template, facts)}{' '}
      <span className={`badge ${byAi ? 'ai' : 'calc'}`}>
        {byAi ? 'Worded by AI, numbers by code' : 'Built-in wording'}
      </span>
    </li>
  );
}

export function Explanation(props: Props) {
  const { current, status, run } = useExplain(props);
  return (
    <section aria-labelledby="why-heading" className="card">
      <h2 id="why-heading">3. What to do today, and why</h2>
      <div className="row">
        <button type="button" onClick={() => void run('en')}>
          Explain with Gemini
        </button>
        <button type="button" lang="hi" onClick={() => void run('hi')}>
          हिंदी में समझाएँ
        </button>
      </div>
      <p role="status" className="muted small">
        {status}
      </p>
      {AREAS.map((area) => {
        const recs = props.recommendations.filter((r) => r.area === area.id);
        if (recs.length === 0) return null;
        return (
          <div key={area.id}>
            <h3>{area.label}</h3>
            <ul className="recs">
              {recs.map((rec) => (
                <RecItem key={rec.id} rec={rec} facts={props.facts} explained={current} />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
