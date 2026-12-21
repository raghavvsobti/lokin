import * as Location from 'expo-location';

import { findPlace } from '../geo';

jest.mock('expo-location', () => ({ geocodeAsync: jest.fn(async () => []) }));
const geocode = Location.geocodeAsync as jest.Mock;

describe('PLACES finding a place from text', () => {
  beforeEach(() => { geocode.mockReset().mockResolvedValue([]); });

  it('PLACES-Geo-01 a city name is found from the bundled list, without asking the phone or the internet', async () => {
    const at = await findPlace('Chandigarh');
    expect(at!.lat).toBeCloseTo(30.74, 1);
    expect(at!.lng).toBeCloseTo(76.79, 1);
    expect(await findPlace('  bombay ')).toEqual(await findPlace('Mumbai'));
    expect(geocode).not.toHaveBeenCalled();
  });

  it('PLACES-Geo-02 anything that is not a city goes to the phone geocoder', async () => {
    geocode.mockResolvedValue([{ latitude: 19.05, longitude: 72.83 }]);
    expect(await findPlace('Hill Road, Bandra West')).toEqual({ lat: 19.05, lng: 72.83 });
    expect(geocode).toHaveBeenCalledWith('Hill Road, Bandra West');
  });

  it('PLACES-Geo-03 nothing typed, nothing found, and a geocoder that fails is no crash', async () => {
    expect(await findPlace('   ')).toBeNull();
    geocode.mockRejectedValue(new Error('no geocoder'));
    expect(await findPlace('some cafe nobody knows')).toBeNull();
  });
});
