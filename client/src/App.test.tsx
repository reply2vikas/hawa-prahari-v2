// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { airFor, defaultHandlers, mockApi, NOW } from './testUtils';

const now = () => NOW;

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderReady() {
  const calls = mockApi(defaultHandlers);
  const user = userEvent.setup();
  render(<App now={now} />);
  await screen.findByRole('heading', { name: /Air in New Delhi now/ });
  return { calls, user };
}

describe('App', () => {
  it('shows live measured air with source, station and distance', async () => {
    await renderReady();
    expect(
      within(screen.getByRole('region', { name: /Air in New Delhi now/ })).getByText(
        /Station near 28.6139/,
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Measured')[0]).toBeInTheDocument();
    expect(screen.getByText(/Indicative index/)).toBeInTheDocument();
  });

  it('covers routines, indoor air and alternatives with code-computed numbers', async () => {
    await renderReady();
    expect(screen.getByRole('heading', { name: 'Low-emission daily routine' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Indoor air' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Sustainable alternatives and their impact' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /when to open the window/ })).toBeInTheDocument();
  });

  it('switching city fetches that city and never keeps the old station', async () => {
    const { calls, user } = await renderReady();
    await user.click(screen.getByRole('button', { name: /Mumbai commuter/ }));
    await screen.findByRole('heading', { name: /Air in Mumbai now/ });
    expect(screen.queryByText(/Station near 28.6139/)).not.toBeInTheDocument();
    expect(calls.some((c) => c.includes('lat=19.076'))).toBe(true);
  });

  it('labels the model estimate when no station is nearby', async () => {
    mockApi({ ...defaultHandlers, '/api/air': () => airFor(28.6, 77.2, false) });
    render(<App now={now} />);
    expect(
      await screen.findByText(/No measuring station reported within 25 km/),
    ).toBeInTheDocument();
  });

  it('shows a clear error when live air is unavailable', async () => {
    mockApi({
      '/api/air': () =>
        new Response(
          JSON.stringify({ error: 'No live air data is available for this place right now.' }),
          { status: 502 },
        ),
    });
    render(<App now={now} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No live air data');
  });

  it('labels AI wording and records it in the session audit', async () => {
    const { user } = await renderReady();
    await user.click(screen.getByRole('button', { name: 'Explain with Gemini' }));
    expect(await screen.findByText('Explained by gemini-3.5-flash-lite.')).toBeInTheDocument();
    expect(screen.getAllByText('Worded by AI, numbers by code').length).toBeGreaterThan(0);
    const gov = screen.getByRole('region', { name: /How this advice was made/ });
    expect(within(gov).getByText(/AI activity in this session \(1\)/)).toBeInTheDocument();
  });

  it('applies a routine read by Gemini only after approval', async () => {
    mockApi({
      ...defaultHandlers,
      '/api/routine': () => ({
        ok: true,
        model: 'gemini-3.5-flash-lite',
        draft: {
          members: [{ name: 'Neha', age: 15, persona: 'student' }],
          activities: [
            {
              memberIndex: 0,
              label: 'Football',
              setting: 'outdoor',
              intensity: 'high',
              startHour: 7,
              durationMin: 60,
              flexible: true,
            },
          ],
          commute: null,
        },
      }),
    });
    const user = userEvent.setup();
    render(<App now={now} />);
    await screen.findByRole('heading', { name: /Air in New Delhi now/ });
    await user.type(
      screen.getByLabelText(/Describe your family/),
      'Neha plays football at 7 every morning.',
    );
    await user.click(screen.getByRole('button', { name: 'Read with Gemini' }));
    await screen.findByText(/Nothing changes until you apply it/);
    expect(screen.queryByRole('heading', { name: /^Neha/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Apply to my household' }));
    expect(await screen.findByRole('heading', { name: /^Neha/ })).toBeInTheDocument();
  });

  it('has no axe accessibility violations once loaded', async () => {
    const { user } = await renderReady();
    await user.click(screen.getByText('Edit household and activities by hand'));
    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  it('searches Indian places and selects one', async () => {
    const { user } = await renderReady();
    await user.type(screen.getByLabelText('Search an Indian city or town'), 'pune');
    await user.click(await screen.findByRole('button', { name: 'Pune, Maharashtra' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Air in Pune now/ })).toBeInTheDocument();
    });
  });
});
