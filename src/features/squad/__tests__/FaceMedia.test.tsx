import { Face } from '@/features/squad/parts';
import { act, renderScreen, screen } from '../../../../test/render';

let release: (ok: boolean) => void = () => undefined;
jest.mock('@/lib/media', () => ({
  ...jest.requireActual('@/lib/media'),
  mediaExists: jest.fn(() => new Promise<boolean>((res) => { release = res; })),
}));

const photo = { id: 'p', path: 'media/squad/p.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 1, w: 200, h: 200, createdAt: 1 };

describe('MEDIA-17 a squad face waits for the file like every other picture', () => {
  it('shows the initial until mediaExists resolves true, then the photo', async () => {
    await renderScreen(<Face p={{ name: 'Asha', photo }} size={48} />);
    expect(screen.queryByTestId('face-photo', { includeHiddenElements: true })).toBeNull();
    await act(async () => { release(true); });
    expect(screen.getByTestId('face-photo', { includeHiddenElements: true })).toBeTruthy();
  });
});
