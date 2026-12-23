// Share to Betterish: photos shared from another app open a sheet that asks where they go.
import '@/features';
import * as router from 'expo-router';

import MemoryEdit from '@/app/MemoryEdit';
import { ShareIn } from '@/features/share/ShareIn';
import * as media from '@/lib/media';
import { registry } from '@/lib/registry';
import { go } from '@/lib/routes';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const mockTake = jest.fn<string[], []>(() => []);
jest.mock('../../modules/betterish-share/src', () => ({ BetterishShare: { take: () => mockTake(), addListener: () => ({ remove: () => {} }) } }));
jest.mock('@/lib/routes', () => ({ ...jest.requireActual('@/lib/routes'), go: jest.fn() }));

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  jest.clearAllMocks();
});

describe('share a photo into Betterish', () => {
  it('SHARE-01 one shared photo asks where it goes and opens that screen with it', async () => {
    mockTake.mockReturnValueOnce(['file:///cache/shared/1.jpg']);
    await renderScreen(<ShareIn />);
    expect(screen.getByText('Add this photo to')).toBeTruthy();
    for (const t of ['Memory', 'Story', 'Tech flex', 'The drip']) expect(screen.getByText(t)).toBeTruthy();
    await fireEvent.press(screen.getByText('Tech flex'));
    expect(go).toHaveBeenCalledWith('GadgetAdd', { shared: 'file:///cache/shared/1.jpg' });
    expect(screen.queryByText('Add this photo to')).toBeNull();
  });

  it('SHARE-02 nothing shared, no sheet', async () => {
    await renderScreen(<ShareIn />);
    expect(screen.queryByText('Add this photo to')).toBeNull();
  });

  it('SHARE-03 the memory form starts with the shared photos', async () => {
    const ref = { id: 'm1', kind: 'photo', path: 'memories/m1.jpg', mime: 'image/jpeg' } as unknown as media.MediaRef;
    const imp = jest.spyOn(media, 'importUri').mockResolvedValue({ ok: true, value: ref });
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ shared: 'file:///a.jpg\nfile:///b.jpg' });
    await renderScreen(<MemoryEdit />);
    await waitFor(() => expect(imp).toHaveBeenCalledTimes(2));
    expect(imp.mock.calls[0]![1]).toMatchObject({ feature: 'memories', kind: 'photo' });
  });
});
