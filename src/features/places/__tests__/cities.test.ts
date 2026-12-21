import { cityOf, cityText, findCities, foldCity } from '../cities';

describe('CITIES the bundled list of cities', () => {
  it('CITIES-01 a city typed any way is found, with where it is and its time zone', () => {
    for (const typed of ['Chandigarh', 'chandigarh', '  CHANDIGARH ', 'Chandigarh, India', 'chandigarh, punjab']) {
      const c = cityOf(typed)!;
      expect(c).toMatchObject({ name: 'Chandigarh', cc: 'IN', country: 'India', tz: 'Asia/Kolkata' });
      expect(c.lat).toBeCloseTo(30.74, 1);
      expect(c.lng).toBeCloseTo(76.79, 1);
    }
  });

  it('CITIES-02 big and small places around the world are in it', () => {
    const want: [string, string, string][] = [
      ['Dubai', 'AE', 'Asia/Dubai'], ['Mohali', 'IN', 'Asia/Kolkata'], ['Panchkula', 'IN', 'Asia/Kolkata'], ['Zirakpur', 'IN', 'Asia/Kolkata'],
      ['London', 'GB', 'Europe/London'], ['Toronto', 'CA', 'America/Toronto'], ['Sydney', 'AU', 'Australia/Sydney'], ['São Paulo', 'BR', 'America/Sao_Paulo'],
      ['Sharjah', 'AE', 'Asia/Dubai'], ['Ludhiana', 'IN', 'Asia/Kolkata'], ['Shimla', 'IN', 'Asia/Kolkata'], ['Kathmandu', 'NP', 'Asia/Kathmandu'],
    ];
    for (const [name, cc, tz] of want) expect(cityOf(name)).toMatchObject({ cc, tz });
    expect(cityOf('sao paulo')?.name).toBe('São Paulo');
  });

  it('CITIES-03 old names and short names people still type work', () => {
    expect(cityOf('Bombay')?.name).toBe('Mumbai');
    expect(cityOf('Bangalore')?.name).toBe('Bengaluru');
    expect(cityOf('Calcutta')?.name).toBe('Kolkata');
    expect(cityOf('Gurgaon')?.name).toBe('Gurugram');
    expect(cityOf('Allahabad')?.name).toBe('Prayagraj');
    expect(cityOf('Mysore')?.name).toBe('Mysuru');
    expect(cityOf('Simla')?.name).toBe('Shimla');
    expect(cityOf('Goa')).toMatchObject({ name: 'Panjim', cc: 'IN' });
    expect(cityOf('Bali')?.cc).toBe('ID');
    expect(cityOf('Zirakpur')?.cc).toBe('IN');
    expect(cityOf('NYC')?.name).toBe('New York City');
    expect(cityOf('New York')?.tz).toBe('America/New_York');
  });

  it('CITIES-04 a shared name is the biggest place, unless a country says otherwise', () => {
    expect(cityOf('Hyderabad')?.cc).toBe('IN');
    expect(cityOf('Hyderabad, Pakistan')?.cc).toBe('PK');
    expect(cityOf('Hyderabad, pk')?.cc).toBe('PK');
    expect(cityOf('London, Canada')?.cc).toBe('CA');
    expect(cityOf('Dubai, UAE')?.cc).toBe('AE');
    expect(cityOf('Paris, USA')?.cc).toBe('US');
  });

  it('CITIES-05 what is not a city is not found', () => {
    expect(cityOf('')).toBeNull();
    expect(cityOf('   ,India')).toBeNull();
    expect(cityOf('zzzz')).toBeNull();
    expect(cityOf('Hill Road, Bandra West')).toBeNull();
    expect(cityOf('Burj Khalifa')).toBeNull();
  });

  it('CITIES-06 typing offers real cities that start with the text, biggest first', () => {
    const ideas = findCities('chand', 6);
    expect(ideas[0]!.name).toBe('Chandigarh');
    expect(ideas.every((c) => foldCity(c.name).startsWith('chand'))).toBe(true);
    expect(findCities('c')).toEqual([]);
    expect(findCities('bomb', 3).length).toBeGreaterThan(0);
    expect(findCities('bombay', 3)[0]!.name).toBe('Mumbai');
    expect(findCities('zzzzzz')).toEqual([]);
  });

  it('CITIES-07 a picked city is kept as text that finds the same city again', () => {
    for (const typed of ['Chandigarh', 'Hyderabad, Pakistan', 'London, Canada', 'Dubai']) {
      const c = cityOf(typed)!;
      const kept = cityText(c);
      expect(cityOf(kept)).toEqual(c);
    }
    expect(cityText(cityOf('Chandigarh')!)).toBe('Chandigarh');
    expect(cityText(cityOf('Hyderabad, Pakistan')!)).toBe('Hyderabad, Pakistan');
  });

  it('CITIES-08 every time zone in the list is a real one the phone can use', () => {
    const data = require('../cities.json') as { tz: string[] };
    const bad = data.tz.filter((tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return false; } catch { return true; } });
    expect(bad).toEqual([]);
  });
});
