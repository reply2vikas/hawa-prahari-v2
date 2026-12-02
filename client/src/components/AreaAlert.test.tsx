// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { airFor, defaultHandlers, mockApi } from '../testUtils';
import { AreaAlert } from './AreaAlert';

const family = [
  { id: 'a', name: 'Asha', age: 36, persona: 'parent' as const },
  { id: 'c', name: 'Kabir', age: 6, persona: 'child' as const },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AreaAlert', () => {
  it('raises a Severe alert for a family with a child on a very poor day (demo)', async () => {
    const calls = mockApi(defaultHandlers);
    const notification = vi.fn();
    vi.stubGlobal('Notification', Object.assign(notification, { permission: 'granted' }));
    const user = userEvent.setup();
    render(<AreaAlert members={family} />);
    await user.click(screen.getByRole('button', { name: /simulate entering New Delhi/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Severe precaution in New Delhi (demo)',
    );
    expect(notification).toHaveBeenCalledOnce();
    expect(calls[0]).toContain('lat=28.61');
  });

  it('stays quiet when the air needs no precaution', async () => {
    mockApi({
      '/api/air': () => ({
        ...airFor(12.97, 77.59),
        measured: { ...airFor(12.97, 77.59).measured!, values: { pm25: 12 } },
      }),
    });
    const user = userEvent.setup();
    render(<AreaAlert members={family} />);
    await user.click(screen.getByRole('button', { name: /simulate entering New Delhi/ }));
    expect(await screen.findByText(/No special precaution/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('watches the device location and can be stopped', async () => {
    mockApi(defaultHandlers);
    const clearWatch = vi.fn();
    const watchPosition = vi.fn((ok: PositionCallback) => {
      ok({ coords: { latitude: 28.6139, longitude: 77.209 } } as GeolocationPosition);
      return 7;
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { watchPosition, clearWatch },
      configurable: true,
    });
    const user = userEvent.setup();
    render(<AreaAlert members={family} />);
    await user.click(screen.getByRole('button', { name: 'Alert me as I move' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('your current area');
    await user.click(screen.getByRole('button', { name: 'Stop area alerts' }));
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(screen.getByText('Area alerts are off.')).toBeInTheDocument();
  });

  it('explains a refused permission and a failed check', async () => {
    mockApi({});
    const watchPosition = vi.fn((_ok: PositionCallback, fail: PositionErrorCallback) => {
      fail({ code: 1 } as GeolocationPositionError);
      return 1;
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { watchPosition, clearWatch: vi.fn() },
      configurable: true,
    });
    const user = userEvent.setup();
    render(<AreaAlert members={family} />);
    await user.click(screen.getByRole('button', { name: 'Alert me as I move' }));
    expect(await screen.findByText('Location permission was not given.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /simulate entering New Delhi/ }));
    expect(await screen.findByText(/Could not check the air/)).toBeInTheDocument();
  });
});
