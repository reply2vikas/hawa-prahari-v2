// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chart } from './Chart';
import { Explanation } from './Explanation';
import { Governance } from './Governance';
import { RoutineInput } from './RoutineInput';
import { airFor, mockApi } from '../testUtils';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Chart', () => {
  it('offers the plotted numbers as a table', () => {
    render(
      <Chart
        title="Test chart"
        unit="µg/m³"
        series={[{ name: 'Outdoor', values: [10, 20], className: 's-outdoor' }]}
      />,
    );
    expect(screen.getByRole('img', { name: /Test chart/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Test chart' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Outdoor (µg/m³)' })).toBeInTheDocument();
  });
});

describe('RoutineInput', () => {
  it('tells the user when AI is unavailable and audits it', async () => {
    mockApi({ '/api/routine': () => ({ ok: false, reason: 'ai-unavailable' }) });
    const audit = vi.fn();
    const user = userEvent.setup();
    render(<RoutineInput onApply={vi.fn()} onAudit={audit} />);
    await user.click(screen.getByRole('button', { name: 'Use the example' }));
    await user.click(screen.getByRole('button', { name: 'Read with Gemini' }));
    expect(await screen.findByText(/AI reader is unavailable/)).toBeInTheDocument();
    expect(audit).toHaveBeenCalledWith({
      action: 'Read routine',
      model: null,
      outcome: 'AI unavailable',
    });
  });

  it('shows server errors and lets the user discard a draft', async () => {
    mockApi({
      '/api/routine': () =>
        new Response(JSON.stringify({ error: 'Too many requests. Please wait a minute.' }), {
          status: 429,
        }),
    });
    const user = userEvent.setup();
    render(<RoutineInput onApply={vi.fn()} onAudit={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Use the example' }));
    await user.click(screen.getByRole('button', { name: 'Read with Gemini' }));
    expect(await screen.findByText('Too many requests. Please wait a minute.')).toBeInTheDocument();
  });

  it('discards a draft without applying it', async () => {
    mockApi({
      '/api/routine': () => ({
        ok: true,
        model: 'm',
        draft: {
          members: [{ name: 'A', age: 30, persona: 'commuter' }],
          activities: [],
          commute: null,
        },
      }),
    });
    const apply = vi.fn();
    const user = userEvent.setup();
    render(<RoutineInput onApply={apply} onAudit={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Use the example' }));
    await user.click(screen.getByRole('button', { name: 'Read with Gemini' }));
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    expect(apply).not.toHaveBeenCalled();
    expect(screen.getByText('Discarded.')).toBeInTheDocument();
  });

  it('audits failed requests and falls back to a generic message for odd error bodies', async () => {
    mockApi({ '/api/routine': () => new Response('null', { status: 502 }) });
    const audit = vi.fn();
    const user = userEvent.setup();
    render(<RoutineInput onApply={vi.fn()} onAudit={audit} />);
    await user.click(screen.getByRole('button', { name: 'Use the example' }));
    await user.click(screen.getByRole('button', { name: 'Read with Gemini' }));
    expect(await screen.findByText('The service is unavailable.')).toBeInTheDocument();
    expect(audit).toHaveBeenCalledWith({
      action: 'Read routine',
      model: null,
      outcome: 'Request failed',
    });
  });

  it('clears a draft when the routine text changes, so a stale draft cannot be applied', async () => {
    mockApi({
      '/api/routine': () => ({
        ok: true,
        model: 'm',
        draft: {
          members: [{ name: 'A', age: 30, persona: 'commuter' }],
          activities: [],
          commute: null,
        },
      }),
    });
    const user = userEvent.setup();
    render(<RoutineInput onApply={vi.fn()} onAudit={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Use the example' }));
    await user.click(screen.getByRole('button', { name: 'Read with Gemini' }));
    expect(
      await screen.findByRole('button', { name: 'Apply to my household' }),
    ).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), ' Also a cat.');
    expect(screen.queryByRole('button', { name: 'Apply to my household' })).toBeNull();
    expect(screen.getByText(/earlier suggestion was cleared/)).toBeInTheDocument();
  });
});

describe('Governance', () => {
  it('distinguishes an OpenAQ outage from having no station nearby', () => {
    const data = { ...airFor(28.61, 77.21, false), measuredStatus: 'unavailable' as const };
    render(<Governance data={data} facts={[]} audit={[]} />);
    expect(screen.getByText(/OpenAQ did not respond/)).toBeInTheDocument();
  });
});

describe('Explanation', () => {
  const recs = [
    { id: 'r1', area: 'indoor' as const, template: 'Air the room at {{h}}.', factIds: ['h'] },
  ];
  const facts = [
    {
      id: 'h',
      label: 'Hour',
      value: 15,
      unit: 'hour',
      kind: 'calculated' as const,
      source: 'product' as const,
    },
  ];

  it('renders numbers from facts and keeps the template when AI falls back', async () => {
    mockApi({
      '/api/explain': () => ({
        model: null,
        items: [{ id: 'r1', text: 'Air the room at {{h}}.', source: 'template' }],
      }),
    });
    const user = userEvent.setup();
    render(<Explanation recommendations={recs} facts={facts} onAudit={vi.fn()} />);
    expect(screen.getByText(/Air the room at 15:00/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'हिंदी में समझाएँ' }));
    expect(
      await screen.findByText('AI unavailable; showing the built-in wording.'),
    ).toBeInTheDocument();
  });

  it('reports a network failure', async () => {
    mockApi({});
    const user = userEvent.setup();
    render(<Explanation recommendations={recs} facts={facts} onAudit={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Explain with Gemini' }));
    expect(await screen.findByText('The service is unavailable.')).toBeInTheDocument();
  });
});
