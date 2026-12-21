import { writeMediaBytes, type MediaRef } from '@/lib/media';
import { act, renderScreen, screen } from '../../../test/render';
import { MediaView } from '../media-view';

let mockPresent = false;
jest.mock('@/lib/media', () => ({
  ...jest.requireActual('@/lib/media'),
  mediaExists: jest.fn(async () => mockPresent),
}));

const photo: MediaRef = { id: 'p9', path: 'media/squad/p9.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 3, createdAt: 1 };
const shown = () => JSON.stringify(screen.toJSON()).includes('media/squad/p9.jpg');
const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); });

describe('MEDIA-18 a synced photo shows when it lands', () => {
  beforeEach(() => { mockPresent = false; });

  it('a tile that drew a blank shows the photo once cloud sync writes it', async () => {
    await renderScreen(<MediaView media={photo} />);
    await settle();
    expect(shown()).toBe(false);
    mockPresent = true;
    await act(async () => { await writeMediaBytes(photo.path, new Uint8Array([1, 2, 3]), 'image/jpeg'); });
    await settle();
    expect(shown()).toBe(true);
  });

  it('a write to another path does not make this one look again', async () => {
    await renderScreen(<MediaView media={photo} />);
    await settle();
    mockPresent = true;
    await act(async () => { await writeMediaBytes('media/squad/other.jpg', new Uint8Array([1]), 'image/jpeg'); });
    await settle();
    expect(shown()).toBe(false);
  });
});
