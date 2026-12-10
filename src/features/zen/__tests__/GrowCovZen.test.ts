import { File, Paths } from 'expo-file-system';
import { advance, useTestClock } from '../../../../test/clock';
import { files } from '../../../../test/mocks';
import { importUri, sweepMedia } from '@/lib/media';
import { behaviorFor, resetMutes } from '@/lib/notify/handler';
import { muteForeground } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { empty, useZen } from '../store';

afterEach(() => { resetMutes(); jest.restoreAllMocks(); });

describe('GROW zen sound and files', () => {
  it('GROW-Audio-09 while zen plays a manifest banner makes no sound, and a medicine ping still rings', () => {
    expect(behaviorFor('manifest').shouldPlaySound).toBe(true);
    muteForeground('zen', true);
    expect(behaviorFor('manifest').shouldPlaySound).toBe(false);
    expect(behaviorFor('manifest').shouldShowList).toBe(true);
    expect(behaviorFor('medicine').shouldPlaySound).toBe(true);
    muteForeground('zen', false);
    expect(behaviorFor('manifest').shouldPlaySound).toBe(true);
  });

  it('GROW-MeditateAdd-21 a temp copy left by a kill during the copy is removed by the next launch sweep', async () => {
    useTestClock('2026-12-10T12:00');
    const src = new File(Paths.cache, 'DocumentPicker/calm.mp3');
    src.create({ intermediates: true });
    src.write(new Uint8Array(64));
    const r = await importUri(src.uri, { feature: 'zen', kind: 'audio', draftId: 'zen-killed' });
    if (!r.ok) throw new Error(r.reason);
    const there = () => Object.keys(files()).some((k) => k.endsWith(r.value.path));
    expect(there()).toBe(true);
    advance(25 * 3_600_000);
    jest.spyOn(registry, 'list').mockReturnValue([{ mediaRefs: () => [], hydrated: () => true, health: () => 'ok' } as never]);
    await sweepMedia(Date.now());
    expect(there()).toBe(false);
  });
});

describe('GROW zen day split', () => {
  it('GROW-MeditatePlay-18 listening that crosses midnight is credited to each day it happened on', () => {
    useZen.setState(empty());
    // 4 minutes before midnight on the 10th until 2 minutes after: 360 seconds ending 00:02 on the 11th.
    useZen.getState().credit(atMin('2026-12-11', 2), 360);
    const byDay = Object.fromEntries(useZen.getState().log.map((l) => [l.day, l.secs]));
    expect(byDay).toEqual({ '2026-12-10': 240, '2026-12-11': 120 });
  });
});
