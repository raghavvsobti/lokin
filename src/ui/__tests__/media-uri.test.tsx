import type { MediaRef } from '@/lib/media';
import { StoryCard } from '@/features/stories/parts';
import { create } from '@/lib/record';
import type { Story } from '@/features/stories/store';
import { act, renderScreen, screen } from '../../../test/render';
import { MediaView } from '../media-view';

let release: (ok: boolean) => void = () => undefined;
jest.mock('@/lib/media', () => ({
  ...jest.requireActual('@/lib/media'),
  mediaExists: jest.fn(() => new Promise<boolean>((res) => { release = res; })),
}));

const photo: MediaRef = { id: 'p1', path: 'media/stories/p1.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 1, createdAt: 1 };
const shown = () => JSON.stringify(screen.toJSON()).includes('media/stories/p1.jpg');

describe('MEDIA-16 pictures wait for the file', () => {
  it('a tile shows its photo only after mediaExists resolves true', async () => {
    await renderScreen(<MediaView media={photo} />);
    expect(screen.getByLabelText('Photo')).toBeTruthy();
    expect(shown()).toBe(false);
    await act(async () => { release(true); });
    expect(shown()).toBe(true);
  });

  it('a file that is not there stays a neutral tile', async () => {
    await renderScreen(<MediaView media={photo} />);
    await act(async () => { release(false); });
    expect(shown()).toBe(false);
  });

  it('a story card cover shows after the file loads', async () => {
    const story = create<Story>({ title: 'T', body: 'B', when: null, people: [], tags: [], media: [photo], memoryIds: [], journalDays: [] }, 1);
    await renderScreen(<StoryCard story={story} people={[]} onPress={() => undefined} />);
    expect(screen.queryByLabelText('Cover photo')).toBeNull();
    await act(async () => { release(true); });
    expect(screen.getByLabelText('Cover photo')).toBeTruthy();
  });
});
