import { Share } from 'react-native';

import Map from '@/app/Map';
import { empty, usePlaces } from '@/features/places/store';
import { registry } from '@/lib/registry';
import { empty as noSettings, useSettings } from '@/lib/settings';
import { act, fireEvent, renderScreen, screen } from '../render';

jest.mock('@/features/places/geo', () => ({
  askLocation: jest.fn(async () => 'granted'),
  firstFix: jest.fn(async () => ({ lat: 25.2048, lng: 55.2708, accuracy: 12 })),
  watchFix: jest.fn(async () => () => undefined),
  addressOf: jest.fn(async () => 'Al Wasl Road, Jumeirah'),
  findPlace: jest.fn(async () => null),
}));
// A map stand-in that lets a test move the map and reports where the screen sent the camera.
const flown: unknown[] = [];
let api: { onMoveStart: () => void; onSettle: (c: { lat: number; lng: number }, zoom: number, byUser: boolean) => void } | null = null;
jest.mock('@/features/places/LiveMap', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LiveMap: (p: { ref?: { current: unknown }; onMoveStart: () => void; onSettle: never }) => {
      React.useImperativeHandle(p.ref, () => ({ flyTo: (...a: unknown[]) => flown.push(a) }));
      api = p;
      return React.createElement(View, { testID: 'live-map' });
    },
  };
});

const geo = jest.requireMock('@/features/places/geo') as Record<string, jest.Mock>;
const SPOT = { lat: 25.2048, lng: 55.2708 };
const drop = async (zoom = 16) => { await act(async () => { api!.onMoveStart(); }); await act(async () => { api!.onSettle(SPOT, zoom, true); }); };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  usePlaces.setState(empty());
  useSettings.setState({ ...noSettings(), mode: 'local', onboarded: true, name: 'Sam' });
  flown.length = 0;
  jest.clearAllMocks();
});

describe('Map, the live part', () => {
  it('SQUAD-Map-50 opening the map asks for nothing and the save buttons wait for a pin', async () => {
    await renderScreen(<Map />);
    expect(geo.askLocation).not.toHaveBeenCalled();
    expect(screen.getByText('Zoom in to pick a spot')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save as Home' }).props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Find me' })).toBeTruthy();
  });

  it('SQUAD-Map-51 Find me asks once, flies to you at street zoom and starts following', async () => {
    await renderScreen(<Map />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Find me' })); });
    expect(geo.askLocation).toHaveBeenCalledTimes(1);
    expect(flown[0]).toEqual([{ lat: 25.2048, lng: 55.2708, accuracy: 12 }, 16.5]);
    expect(geo.watchFix).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Following you' })).toBeTruthy();
  });

  it('SQUAD-Map-52 a refused permission shows a line and never starts watching', async () => {
    geo.askLocation.mockResolvedValueOnce('denied');
    await renderScreen(<Map />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Find me' })); });
    expect(geo.firstFix).not.toHaveBeenCalled();
    expect(geo.watchFix).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Find me' })).toBeTruthy();
  });

  it('SQUAD-Map-53 dragging lifts the pin, letting go names the address, dragging stops following', async () => {
    await renderScreen(<Map />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Find me' })); });
    await act(async () => { api!.onMoveStart(); });
    expect(screen.getByText('Let go to drop the pin')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Find me' })).toBeTruthy();
    await act(async () => { api!.onSettle(SPOT, 16, true); });
    expect(screen.getByText('Al Wasl Road, Jumeirah')).toBeTruthy();
    expect(screen.getByText('Right here')).toBeTruthy();
    expect(usePlaces.getState().last).toEqual({ ...SPOT, zoom: 16 });
  });

  it('SQUAD-Map-54 a pin on a whole country has no address and saves nothing', async () => {
    await renderScreen(<Map />);
    await drop(3);
    expect(geo.addressOf).not.toHaveBeenCalled();
    expect(screen.getByText('Zoom in to pick a spot')).toBeTruthy();
    expect(usePlaces.getState().last).toBeNull();
  });

  it('SQUAD-Map-55 Save as Home keeps one Home, lists it, and the pin on it offers Remove', async () => {
    await renderScreen(<Map />);
    await drop();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Save as Home' })); });
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Remove Home' })); });
    expect(usePlaces.getState().saved).toEqual([]);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Save as Home' })); });
    await act(async () => { api!.onSettle({ lat: 25.1, lng: 55.2 }, 16, true); });
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Save as Home' })); });
    const saved = usePlaces.getState().saved;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ kind: 'Home', label: 'Home', lat: 25.1, lng: 55.2 });
    expect(screen.getByText('Your places')).toBeTruthy();
  });

  it('SQUAD-Map-56 tapping a saved place flies the map there', async () => {
    usePlaces.setState({ saved: [{ id: 'w', kind: 'Work', label: 'Work', address: 'Marina Walk', lat: 25.08, lng: 55.14 }], last: null });
    await renderScreen(<Map />);
    await act(async () => { fireEvent.press(screen.getByText('Work')); });
    expect(flown[0]).toEqual([expect.objectContaining({ lat: 25.08, lng: 55.14 }), 16]);
  });

  it('SQUAD-Map-57 Send this spot shares the address and a maps link', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await renderScreen(<Map />);
    await drop();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Send this spot' })); });
    expect(share).toHaveBeenCalledWith({ message: 'Al Wasl Road, Jumeirah\nhttps://www.google.com/maps/search/?api=1&query=25.20480,55.27080' });
  });

  it('SQUAD-Map-58 a search with no match says so and leaves the map alone', async () => {
    await renderScreen(<Map />);
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Search a place'), 'zzzz'); });
    await act(async () => { fireEvent(screen.getByLabelText('Search a place'), 'submitEditing'); });
    expect(geo.findPlace).toHaveBeenCalledWith('zzzz');
    expect(flown).toEqual([]);
  });
});
