import { useId, useState } from 'react';
import type { RoutineDraftData } from '../../../shared/apiSchemas.js';
import { parseRoutine } from '../api.js';
import { hourLabel, PERSONA_LABEL } from '../labels.js';
import type { AuditFn } from './Governance.js';

interface Props {
  onApply: (draft: RoutineDraftData) => void;
  onAudit: AuditFn;
}

interface Draft {
  draft: RoutineDraftData;
  model: string;
}

export const EXAMPLE_ROUTINE =
  'Main aur meri wife office jaate hain car se, 12 km. Beta 6 saal ka hai, 7:30 baje school walk karta hai aur shaam 5 baje park mein khelta hai. Dadi 68 ki hain, subah 6 baje walk karti hain.';

function useRoutineReader(onAudit: AuditFn) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const read = async (text: string) => {
    setBusy(true);
    setDraft(null);
    setStatus('Reading your routine…');
    try {
      const result = await parseRoutine(text);
      if (result.ok) {
        setDraft({ draft: result.draft, model: result.model });
        setStatus('Check the household below, then apply it.');
        onAudit({
          action: 'Read routine',
          model: result.model,
          outcome: 'Draft shown for approval',
        });
      } else {
        setStatus('The AI reader is unavailable right now. Edit the household by hand below.');
        onAudit({ action: 'Read routine', model: null, outcome: 'AI unavailable' });
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read the routine.');
      onAudit({ action: 'Read routine', model: null, outcome: 'Request failed' });
    } finally {
      setBusy(false);
    }
  };
  return { draft, setDraft, status, setStatus, busy, read };
}

function DraftPreview({
  draft,
  onApply,
  onDiscard,
}: {
  draft: Draft;
  onApply: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="draft" aria-label="Household read from your routine">
      <p className="small">
        <span className="badge ai">AI suggestion</span> Read by {draft.model}. Nothing changes until
        you apply it.
      </p>
      <ul>
        {draft.draft.members.map((m, i) => (
          <li key={`${m.name}-${i}`}>
            <strong>{m.name}</strong>, {m.age}, {PERSONA_LABEL[m.persona]}:{' '}
            {draft.draft.activities
              .filter((a) => a.memberIndex === i)
              .map((a) => `${a.label} at ${hourLabel(a.startHour)}`)
              .join('; ') || 'no activities'}
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" onClick={onApply}>
          Apply to my household
        </button>
        <button type="button" className="secondary" onClick={onDiscard}>
          Discard
        </button>
      </div>
    </div>
  );
}

export function RoutineInput({ onApply, onAudit }: Props) {
  const [text, setText] = useState('');
  const reader = useRoutineReader(onAudit);
  const id = useId();
  const decide = (apply: boolean) => {
    const current = reader.draft;
    if (!current) return;
    if (apply) onApply(current.draft);
    reader.setDraft(null);
    reader.setStatus(apply ? 'Applied.' : 'Discarded.');
    onAudit({
      action: 'Apply routine',
      model: current.model,
      outcome: apply ? 'Approved by you' : 'Rejected by you',
    });
  };
  return (
    <div className="routine">
      <label htmlFor={id}>Describe your family&apos;s day (English, Hindi or Hinglish)</label>
      <textarea
        id={id}
        rows={3}
        maxLength={600}
        value={text}
        placeholder={EXAMPLE_ROUTINE}
        onChange={(e) => {
          setText(e.target.value);
          if (reader.draft) {
            reader.setDraft(null);
            reader.setStatus('Routine changed, so the earlier suggestion was cleared.');
          }
        }}
      />
      <div className="row">
        <button
          type="button"
          disabled={reader.busy || text.trim().length < 10}
          onClick={() => void reader.read(text)}
        >
          Read with Gemini
        </button>
        <button
          type="button"
          className="link"
          onClick={() => {
            setText(EXAMPLE_ROUTINE);
            reader.setDraft(null);
          }}
        >
          Use the example
        </button>
      </div>
      <p role="status" className="muted">
        {reader.status}
      </p>
      {reader.draft && (
        <DraftPreview
          draft={reader.draft}
          onApply={() => {
            decide(true);
          }}
          onDiscard={() => {
            decide(false);
          }}
        />
      )}
    </div>
  );
}
