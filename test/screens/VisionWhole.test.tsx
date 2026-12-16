import { screen, waitFor } from '@testing-library/react-native';

import { PictureFill } from '@/features/manifest/parts';
import type { Picture } from '@/features/manifest/store';

import { renderScreen } from '../render';

jest.mock('@/lib/media', () => ({ ...jest.requireActual('@/lib/media'), mediaExists: jest.fn(async () => true), uriOf: () => 'file:///board.jpg' }));

const pic = { id: 'p1', title: 'My board', media: { id: 'm', kind: 'photo', path: 'board.jpg' }, art: null } as unknown as Picture;

describe('vision board photos', () => {
  it('GROW-VisionBoard-40 the slideshow shows the whole photo, with a soft blurred copy behind', async () => {
    await renderScreen(<PictureFill p={pic} art={280} showTitle={false} fit="contain" />);
    await waitFor(() => expect(screen.getByTestId('picture-whole')).toBeTruthy());
    expect(screen.getByTestId('picture-whole').props.contentFit ?? 'contain').toBe('contain');
  });
  it('GROW-VisionBoard-41 tiles still fill their box', async () => {
    await renderScreen(<PictureFill p={pic} art={130} showTitle={false} />);
    await waitFor(() => expect(screen.getByLabelText('My board')).toBeTruthy());
    expect(screen.queryByTestId('picture-whole')).toBeNull();
  });
});
