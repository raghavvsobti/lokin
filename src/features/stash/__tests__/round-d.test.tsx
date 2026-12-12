import '@/features/pending-stats';
import '@/features/gadgets/store';
import '@/features/gadgets/selectors';
import '@/features/home/store';
import '@/features/home/selectors';
import '@/features/lists/selectors';
import '@/features/supplies/store';
import '@/features/supplies/selectors';
import '@/features/vault/selectors';
import '@/features/wardrobe/selectors';
import { router } from 'expo-router';

import Things from '@/app/stash';
import { StickerGrid } from '@/features/stash/Sticker';
import { ValueRow } from '@/features/stash/parts';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { HERO } from '@/theme';
import { fireEvent, renderScreen, screen } from '../../../../test/render';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  jest.clearAllMocks();
});

describe('Stash round D', () => {
  it('DRIP-Things-17 an empty drawer offers the two first steps as buttons', async () => {
    await renderScreen(<Things />);
    expect(screen.getByText('Empty drawer.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Add a piece to the drip' }));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/ClothAdd' }));
    expect(screen.getByRole('button', { name: 'Add a document' })).toBeTruthy();
  });

  it('DRIP-Things-18 a long tile trail sits in a growing, shrinking box in a wrapping row, so it drops under the icon instead of spilling out', async () => {
    await renderScreen(<StickerGrid items={[{ key: 'a', icon: 'laptop', title: 'Refill radar', trail: 'All stocked', to: 'Supplies', bg: HERO.mint }]} />);
    const trail = screen.getByText('All stocked');
    expect(trail.parent?.props.style).toEqual(expect.objectContaining({ flexGrow: 1, flexShrink: 1, minWidth: 0 }));
  });

  it('DRIP-Things-19 a value row keeps the value and its arrow together', async () => {
    await renderScreen(<ValueRow title="Worn with" value="Navy bomber and white shirt" chevron onPress={() => undefined} />);
    const value = screen.getByText('Navy bomber and white shirt');
    expect(value.parent?.parent?.props.style).toEqual(expect.objectContaining({ flexDirection: 'row' }));
  });
});
