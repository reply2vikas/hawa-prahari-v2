// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { defaultHandlers, mockApi, NOW } from '../testUtils';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function ready() {
  mockApi(defaultHandlers);
  const user = userEvent.setup();
  render(<App now={() => NOW} />);
  await screen.findByRole('heading', { name: /Air in New Delhi now/ });
  return user;
}

describe('editing the household', () => {
  it('renames a member, adds and removes activities and members', async () => {
    const user = await ready();
    await user.click(screen.getByText('Edit household and activities by hand'));
    const name = screen.getAllByLabelText('Name')[0]!;
    await user.clear(name);
    await user.type(name, 'Priya');
    expect(await screen.findByRole('heading', { name: /^Priya/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '+ Add an activity for Priya' }));
    const starts = screen.getAllByLabelText('Starts (hour)');
    await user.clear(starts.at(-1)!);
    await user.type(starts.at(-1)!, '15');
    await user.selectOptions(screen.getAllByLabelText('Where').at(-1)!, 'home');
    await user.selectOptions(screen.getAllByLabelText('Effort').at(-1)!, 'light');
    await user.click(screen.getAllByLabelText('Time can change').at(-1)!);
    await user.clear(screen.getAllByLabelText('Minutes').at(-1)!);
    await user.type(screen.getAllByLabelText('Minutes').at(-1)!, '45');
    await user.clear(screen.getAllByLabelText('Activity').at(-1)!);
    await user.type(screen.getAllByLabelText('Activity').at(-1)!, 'Yoga');
    await user.click(screen.getByRole('button', { name: 'Remove Yoga' }));
    await user.click(screen.getByRole('button', { name: '+ Add a family member' }));
    await user.selectOptions(screen.getAllByLabelText('Who').at(-1)!, 'senior');
    await user.clear(screen.getAllByLabelText('Age').at(-1)!);
    await user.type(screen.getAllByLabelText('Age').at(-1)!, '72');
    expect(await screen.findByText(/Senior \(60\+\), 72/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove New member' }));
    expect(screen.queryByText(/Senior \(60\+\), 72/)).not.toBeInTheDocument();
  });

  it('changes the home, purifier and smoke sources, and the plan updates', async () => {
    const user = await ready();
    const section = screen.getByRole('region', { name: /when to open the window/ });
    await user.click(within(section).getByRole('button', { name: 'Mosquito coil at 21:00' }));
    expect(within(section).getByRole('button', { name: 'Mosquito coil at 21:00' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.clear(within(section).getByLabelText('Purifier CADR (m³/h, 0 = none)'));
    await user.type(within(section).getByLabelText('Purifier CADR (m³/h, 0 = none)'), '300');
    await user.click(within(section).getByLabelText('Run the purifier while windows are shut'));
    await user.clear(within(section).getByLabelText('Air volume (m³)'));
    await user.type(within(section).getByLabelText('Air volume (m³)'), '80');
    expect(within(section).getByText(/Air the home at/)).toBeInTheDocument();
  });

  it('changes the commute and shows the monthly CO2', async () => {
    const user = await ready();
    const section = screen.getByRole('region', { name: /Cleaner ways to get around/ });
    await user.selectOptions(within(section).getByLabelText('Usual commute'), 'walk');
    expect(within(section).getByText(/0.0 kg CO2/)).toBeInTheDocument();
    await user.selectOptions(within(section).getByLabelText('Usual commute'), 'cab');
    await user.clear(within(section).getByLabelText('One way (km)'));
    await user.type(within(section).getByLabelText('One way (km)'), '20');
    await user.clear(within(section).getByLabelText('Days a week'));
    await user.type(within(section).getByLabelText('Days a week'), '6');
    expect(within(section).getByRole('rowheader', { name: 'Metro' })).toBeInTheDocument();
  });
});

describe('location', () => {
  it('uses a rounded device location when allowed', async () => {
    const getCurrentPosition = vi.fn((ok: PositionCallback) => {
      ok({ coords: { latitude: 22.57264, longitude: 88.36389 } } as GeolocationPosition);
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    });
    const user = await ready();
    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(
      await screen.findByRole('heading', { name: /Air in Your area now/ }),
    ).toBeInTheDocument();
  });

  it('explains when location permission is refused', async () => {
    const getCurrentPosition = vi.fn((_ok: PositionCallback, fail: PositionErrorCallback) => {
      fail({ code: 1 } as GeolocationPositionError);
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    });
    const user = await ready();
    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(await screen.findByText(/Location permission was not given/)).toBeInTheDocument();
  });

  it('reports when place search fails or finds nothing', async () => {
    const user = await ready();
    mockApi({ ...defaultHandlers, '/api/places': () => ({ places: [] }) });
    await user.type(screen.getByLabelText('Search an Indian city or town'), 'zzz');
    expect(await screen.findByText('No Indian place found with that name.')).toBeInTheDocument();
    mockApi({ ...defaultHandlers, '/api/places': () => new Response('{}', { status: 502 }) });
    await user.type(screen.getByLabelText('Search an Indian city or town'), 'q');
    expect(await screen.findByText(/Place search is unavailable/)).toBeInTheDocument();
  });
});
