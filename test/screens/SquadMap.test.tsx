import { router } from 'expo-router';
import { Share } from 'react-native';

import Map from '@/app/Map';
import { geoKey } from '@/features/places/logic';
import { empty, usePlaces } from '@/features/places/store';
import { seed as squadSeed, useSquad } from '@/features/squad/store';
import { registry } from '@/lib/registry';
import { empty as noSettings, useSettings } from '@/lib/settings';
import { within } from '@testing-library/react-native';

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
const fitted: unknown[] = [];
let earthed = 0;
let api: { onMode?: (m: 'earth' | 'streets') => void; onMoveStart: () => void; onSettle: (c: { lat: number; lng: number }, zoom: number, byUser: boolean) => void; friends: { id: string; name: string; label: string; ids: string[]; offset: number[]; lat: number; lng: number; folk: { id: string; guess: boolean }[] }[]; selectedId: string | null; onPickFriend: (id: string) => void; onPickPerson: (id: string) => void; arcs: unknown[] } | null = null;
jest.mock('@/features/places/LiveMap', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LiveMap: (p: { ref?: { current: unknown }; onMoveStart: () => void; onSettle: never; friends: never; selectedId: never; onPickFriend: never; onPickPerson: never; arcs: never }) => {
      React.useImperativeHandle(p.ref, () => ({ flyTo: (...a: unknown[]) => flown.push(a), fit: (...a: unknown[]) => fitted.push(a), earth: () => { earthed += 1; } }));
      api = p;
      return React.createElement(View, { testID: 'live-map' });
    },
  };
});

const geo = jest.requireMock('@/features/places/geo') as Record<string, jest.Mock>;
const SPOT = { lat: 25.2048, lng: 55.2708 };
/** Come down to the streets and take the pin out. It is not out until asked for. */
const pinOut = async () => {
  await act(async () => { api!.onMode!('streets'); });
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Drop a pin' })); });
};
const drop = async (zoom = 16) => { await pinOut(); await act(async () => { api!.onMoveStart(); }); await act(async () => { api!.onSettle(SPOT, zoom, true); }); };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  usePlaces.setState(empty());
  useSettings.setState({ ...noSettings(), mode: 'local', onboarded: true, name: 'Sam' });
  flown.length = 0;
  fitted.length = 0;
  earthed = 0;
  useSquad.setState({ people: [], calls: [] });
  jest.clearAllMocks();
});

describe('Map, the live part', () => {
  it('SQUAD-Map-50 opening the map asks for nothing, shows no pin, and saving starts by dropping one', async () => {
    await renderScreen(<Map />);
    expect(geo.askLocation).not.toHaveBeenCalled();
    expect(screen.getByText('Nobody on the map yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save as Home' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Drop a pin to save a spot' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Find me' })).toBeTruthy();
  });

  it('SQUAD-Map-84 the pin only comes out when asked for, names nothing until then, and goes away again', async () => {
    usePlaces.setState({ ...empty(), last: { ...SPOT, zoom: 15 } });
    await renderScreen(<Map />);
    expect(screen.queryByTestId('center-pin', { includeHiddenElements: true })).toBeNull();
    await act(async () => { api!.onSettle(SPOT, 16, true); });
    expect(geo.addressOf).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Drop a pin' })); });
    expect(screen.getByTestId('center-pin', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Al Wasl Road, Jumeirah')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save as Home' }).props.accessibilityState?.disabled).toBe(false);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Put the pin away' })); });
    expect(screen.queryByTestId('center-pin', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Al Wasl Road, Jumeirah')).toBeNull();
  });

  it('SQUAD-Map-80 a first visit opens on the whole Earth: no pin to drop, no Earth button to press', async () => {
    await renderScreen(<Map />);
    expect(screen.queryByTestId('center-pin', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'See the whole Earth' })).toBeNull();
  });

  it('SQUAD-Map-81 down on the streets the pin is back and the Earth button pulls all the way out', async () => {
    await renderScreen(<Map />);
    await pinOut();
    expect(screen.getByTestId('center-pin', { includeHiddenElements: true })).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'See the whole Earth' })); });
    expect(earthed).toBe(1);
    await act(async () => { api!.onMode!('earth'); });
    expect(screen.queryByTestId('center-pin', { includeHiddenElements: true })).toBeNull();
  });

  it('SQUAD-Map-82 a visit that left off in a city opens back on its streets', async () => {
    usePlaces.setState({ ...empty(), last: { ...SPOT, zoom: 15 } });
    await renderScreen(<Map />);
    expect(screen.getByRole('button', { name: 'Drop a pin' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'See the whole Earth' })).toBeTruthy();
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
    await pinOut();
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
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Search people or places'), 'zzzz'); });
    await act(async () => { fireEvent(screen.getByLabelText('Search people or places'), 'submitEditing'); });
    expect(geo.findPlace).toHaveBeenCalledWith('zzzz');
    expect(flown).toEqual([]);
  });

  describe('friends on the map', () => {
    const ROHAN = () => squadSeed().people.find((p) => p.name.startsWith('Rohan'))!;
    const DUBAI = { lat: 25.2048, lng: 55.2708 };

    it('SQUAD-Map-70 a person with a city is looked up once, cached, and drawn at the cached spot', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [rohan] });
      geo.findPlace.mockResolvedValue(DUBAI);
      await renderScreen(<Map />);
      expect(geo.findPlace).toHaveBeenCalledTimes(1);
      expect(geo.findPlace).toHaveBeenCalledWith('Dubai');
      expect(usePlaces.getState().geo[geoKey(rohan.id, 'Dubai')]).toEqual(DUBAI);
      expect(api!.friends).toEqual([expect.objectContaining({ id: rohan.id, lat: DUBAI.lat, lng: DUBAI.lng, offset: [0, 0] })]);
    });

    it('SQUAD-Map-71 a cached city is not looked up again', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [rohan] });
      usePlaces.setState({ geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI } });
      geo.findPlace.mockClear();
      await renderScreen(<Map />);
      expect(geo.findPlace).not.toHaveBeenCalled();
      expect(api!.friends).toHaveLength(1);
    });

    it('SQUAD-Map-72 two friends in one city share one bubble named for both', async () => {
      const rohan = ROHAN();
      const other = { ...rohan, id: 'zed', name: 'Raghav Sobti' };
      useSquad.setState({ people: [rohan, other] });
      geo.findPlace.mockResolvedValue(DUBAI);
      await renderScreen(<Map />);
      expect(api!.friends).toHaveLength(1);
      expect(api!.friends[0]).toEqual(expect.objectContaining({ id: rohan.id, label: 'Rohan & Raghav', ids: [rohan.id, 'zed'], offset: [0, 0] }));
    });

    it('SQUAD-Map-83 a crowd in one city is the first name and how many more, and its bubble opens the list of them', async () => {
      const rohan = ROHAN();
      const crowd = Array.from({ length: 10 }, (_, i) => ({ ...rohan, id: `p${i}`, name: `Friend${i} Kumar` }));
      const far = { ...rohan, id: 'lon', name: 'Maya Shah', city: 'London' };
      useSquad.setState({ people: [rohan, ...crowd, far] });
      usePlaces.setState({ geo: { ...Object.fromEntries([rohan, ...crowd].map((p) => [geoKey(p.id, 'Dubai'), DUBAI])), [geoKey('lon', 'London')]: { lat: 51.5, lng: -0.12 } } });
      await renderScreen(<Map />);
      expect(api!.friends.map((f) => f.label)).toEqual(['Rohan & 10 more', 'Maya']);
      await act(async () => { api!.onPickFriend(rohan.id); });
      expect(flown[0]).toEqual([{ lat: expect.closeTo(DUBAI.lat - 0.0149, 3), lng: DUBAI.lng }, 12.5]);
      expect(api!.selectedId).toBe(rohan.id);
      expect(screen.getByTestId('crowd-card')).toBeTruthy();
      expect(screen.getByText('11 people in Dubai')).toBeTruthy();
      expect(screen.queryByTestId('friend-card')).toBeNull();
      // Picking one of them from the list opens that person's own card.
      await act(async () => { fireEvent.press(within(screen.getByTestId('crowd-card')).getByText('Friend3 Kumar')); });
      expect(api!.selectedId).toBe('p3');
      // A name goes deeper than the bubble did: down among the buildings.
      expect(flown[1]).toEqual([{ lat: expect.closeTo(DUBAI.lat - 0.0048, 3), lng: DUBAI.lng }, 15]);
      expect(screen.getByTestId('friend-card')).toBeTruthy();
      expect(screen.queryByTestId('crowd-card')).toBeNull();
    });

    it('SQUAD-Map-85 typing a name lists matching people: a tap flies to them, with a city or without', async () => {
      const rohan = ROHAN();
      const noCity = { ...rohan, id: 'rk', name: 'Rohit Kapoor', city: undefined };
      const other = { ...rohan, id: 'maya', name: 'Maya Shah' };
      useSquad.setState({ people: [rohan, noCity, other] as never });
      usePlaces.setState({ geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI, [geoKey('maya', 'Dubai')]: DUBAI } });
      await renderScreen(<Map />);
      expect(screen.queryByTestId('search-hits')).toBeNull();
      await act(async () => { fireEvent.changeText(screen.getByLabelText('Search people or places'), 'roh'); });
      const hits = within(screen.getByTestId('search-hits'));
      expect(hits.getByText('Rohan Mehta')).toBeTruthy();
      expect(hits.getByText('Rohit Kapoor')).toBeTruthy();
      expect(hits.queryByText('Maya Shah')).toBeNull();
      expect(hits.getByText('Search places for “roh”')).toBeTruthy();
      await act(async () => { fireEvent.press(hits.getByLabelText('Rohit Kapoor, show on the map')); });
      expect(api!.selectedId).toBe('rk');
      expect(screen.getByText('A guess from their time zone. Set their city to pin them.')).toBeTruthy();
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Set their city' })); });
      expect(router.push).toHaveBeenCalledWith({ pathname: '/PersonAdd', params: { id: 'rk', open: 'city' } });
      flown.length = 0;
      await act(async () => { fireEvent.changeText(screen.getByLabelText('Search people or places'), 'roh'); });
      await act(async () => { fireEvent.press(screen.getByLabelText('Rohan Mehta, show on the map')); });
      expect(flown[0]).toEqual([{ lat: expect.closeTo(DUBAI.lat - 0.0048, 3), lng: DUBAI.lng }, 15]);
      expect(api!.selectedId).toBe(rohan.id);
      expect(screen.queryByTestId('search-hits')).toBeNull();
      expect(geo.findPlace).not.toHaveBeenCalledWith('roh');
    });

    it('SQUAD-Map-86 a city saved without a time zone gets its zone when the map opens, and a set zone is left alone', async () => {
      const rohan = ROHAN();
      const a = { ...rohan, id: 'a', name: 'Aman', city: 'Chandigarh', tz: undefined };
      const b = { ...rohan, id: 'b', name: 'Bela', city: 'Chandigarh', tz: 'Europe/London' };
      const c = { ...rohan, id: 'c', name: 'Cy', city: 'Smallville', tz: undefined };
      useSquad.setState({ people: [a, b, c] as never });
      await renderScreen(<Map />);
      const by = (id: string) => useSquad.getState().people.find((p) => p.id === id)!;
      expect(by('a').tz).toBe('Asia/Kolkata');
      expect(by('b').tz).toBe('Europe/London');
      expect(by('c').tz).toBeUndefined();
    });

    it('SQUAD-Map-78 a city the map cannot find shows the person at a guess, and is not looked up again on every render', async () => {
      useSquad.setState({ people: [{ ...ROHAN(), city: 'Nowhere' }] });
      geo.findPlace.mockResolvedValue(null);
      const r = await renderScreen(<Map />);
      await r.rerender(<Map />);
      expect(api!.friends.map((f) => f.folk)).toEqual([[expect.objectContaining({ guess: true })]]);
      await act(async () => { api!.onPickFriend(api!.friends[0]!.id); });
      expect(screen.getByText('The map could not find “Nowhere”. This spot is a guess.')).toBeTruthy();
      expect(geo.findPlace).toHaveBeenCalledTimes(1);
    });

    it('SQUAD-Map-87 everyone is on the map: with a city, by time zone, by phone number, or parked near you', async () => {
      const base = { ...ROHAN(), city: undefined, tz: undefined, phone: undefined };
      useSquad.setState({ people: [{ ...base, id: 'none', name: 'Nobody Knows' }, { ...base, id: 'tel', name: 'Kiwi', phone: '+64 21 123 4567' }, { ...base, id: 'tz', name: 'Tokyo Tim', tz: 'Asia/Tokyo' }, { ...base, id: 'city', name: 'Dee', city: 'Dubai' }] as never });
      usePlaces.setState({ geo: { [geoKey('city', 'Dubai')]: DUBAI } });
      await renderScreen(<Map />);
      expect(api!.friends.flatMap((f) => f.ids).sort()).toEqual(['city', 'none', 'tel', 'tz']);
      expect(api!.friends.flatMap((f) => f.folk).filter((f) => !f.guess).map((f) => f.id)).toEqual(['city']);
      expect(screen.getByText('4 people on the map')).toBeTruthy();
      expect(screen.getByText('3 are guesses, with a dashed ring.')).toBeTruthy();
      expect(screen.getByText('Somewhere in New Zealand, a guess')).toBeTruthy();
    });

    it('SQUAD-Map-88 friends in nearby cities share a bunch from far out and come apart up close', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [rohan, { ...rohan, id: 'ad', name: 'Adi Das', city: 'Abu Dhabi' }] });
      usePlaces.setState({ geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI, [geoKey('ad', 'Abu Dhabi')]: { lat: 24.45, lng: 54.38 } } });
      await renderScreen(<Map />);
      expect(api!.friends.map((f) => f.ids)).toEqual([[rohan.id, 'ad']]);
      await act(async () => { api!.onPickFriend(rohan.id); });
      // The camera goes to where both fit, and the list keeps both while they come apart.
      expect(fitted).toHaveLength(1);
      await act(async () => { api!.onSettle(DUBAI, 9, false); });
      expect(api!.friends.map((f) => f.ids)).toEqual([[rohan.id], ['ad']]);
      expect(screen.getByText('2 people around here')).toBeTruthy();
      // A face inside a bunch goes straight to that person.
      await act(async () => { api!.onPickPerson('ad'); });
      expect(api!.selectedId).toBe('ad');
    });

    it('SQUAD-Map-89 lines run from your Home to far away places you saved, never to a guess', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [rohan, { ...rohan, id: 'g', name: 'Guess', city: undefined, tz: 'Asia/Tokyo' }] });
      usePlaces.setState({ ...empty(), saved: [{ id: 'home', kind: 'Home', label: 'Home', address: '', lat: 51.5, lng: -0.12 }], geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI } });
      await renderScreen(<Map />);
      expect(api!.arcs).toHaveLength(1);
    });

    it('SQUAD-Map-73 tapping a bubble flies there and opens the card with honest copy and the three buttons', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [{ ...rohan, phone: '+971501234567' }] });
      usePlaces.setState({ geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI } });
      await renderScreen(<Map />);
      await act(async () => { api!.onPickFriend(rohan.id); });
      expect(flown[0]).toEqual([{ lat: expect.closeTo(DUBAI.lat - 0.0048, 3), lng: DUBAI.lng }, 15]);
      expect(api!.selectedId).toBe(rohan.id);
      expect(screen.getByText('Pinned in Dubai because you saved it. Not their live spot.')).toBeTruthy();
      expect(screen.getByText('No call logged yet')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'WhatsApp' }).props.accessibilityState?.disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Call' }).props.accessibilityState?.disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Open profile' })).toBeTruthy();
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Close' })); });
      expect(screen.queryByTestId('friend-card')).toBeNull();
    });

    it('SQUAD-Map-74 without a number WhatsApp and Call are off and the card says why', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [rohan] });
      usePlaces.setState({ geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI } });
      await renderScreen(<Map />);
      await act(async () => { api!.onPickFriend(rohan.id); });
      expect(screen.getByRole('button', { name: 'WhatsApp' }).props.accessibilityState?.disabled).toBe(true);
      expect(screen.getByText('Add their number on their profile to message or call.')).toBeTruthy();
    });

    it('SQUAD-Map-75 Fit everyone fits friends and you with one camera move', async () => {
      const rohan = ROHAN();
      useSquad.setState({ people: [rohan] });
      usePlaces.setState({ geo: { [geoKey(rohan.id, 'Dubai')]: DUBAI } });
      geo.firstFix.mockResolvedValueOnce({ lat: 19.05, lng: 72.83, accuracy: 12 });
      await renderScreen(<Map />);
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Find me' })); });
      flown.length = 0;
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Fit everyone' })); });
      expect(flown).toEqual([]);
      expect(fitted).toEqual([[[55.2708, 19.05, 72.83, 25.2048].map((n) => expect.closeTo(n, 4)), expect.objectContaining({ left: 56, right: 56 })]]);
    });

    it('SQUAD-Map-77 with nobody on the map and no fix there is no Fit everyone button', async () => {
      await renderScreen(<Map />);
      expect(screen.queryByRole('button', { name: 'Fit everyone' })).toBeNull();
    });

    it('SQUAD-Map-76 live sharing stays off with its line, and the friend list says the city is not live', async () => {
      await renderScreen(<Map />);
      expect(screen.getByRole('button', { name: 'Start sharing' }).props.accessibilityState?.disabled).toBe(true);
      expect(screen.getByText('Sharing arrives with squad accounts.')).toBeTruthy();
      expect(screen.getByText('On the map')).toBeTruthy();
      expect(screen.getByText('Friends sit in the city you saved for them. It is not where they are right now. A dashed ring is a guess.')).toBeTruthy();
    });
  });
});
