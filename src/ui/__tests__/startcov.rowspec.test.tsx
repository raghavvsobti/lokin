import { router } from 'expo-router';

import { Group, type RowSpec } from '@/ui';
import { fireEvent, renderScreen, screen } from '../../../test/render';

describe('Group rows', () => {
  it('START-Settings-18 a row that has both to and onPress fails the type check (tsc runs this file)', async () => {
    // @ts-expect-error a row opens a screen or runs code, never both
    const both: RowSpec = { title: 'Both', to: 'Water', onPress: () => undefined };
    const press = jest.fn();
    const ok: RowSpec[] = [
      { title: 'Opens', to: 'Water' },
      { title: 'Runs', onPress: press, chevron: true },
    ];
    expect(both.title).toBe('Both');
    await renderScreen(<Group rows={ok} />);
    await fireEvent.press(screen.getByText('Runs'));
    expect(press).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Opens'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Water' }));
  });
});
