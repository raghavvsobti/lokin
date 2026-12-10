import { Text } from 'react-native';
import { TabHeader } from '@/ui/screen';
import { renderScreen, screen } from '../../../test/render';

describe('TabHeader', () => {
  it('UI-TabHeader-01 logo, bell and profile are buttons screen readers can name', async () => {
    await renderScreen(<TabHeader title="Today" sub={<Text>sub</Text>} />);
    expect(screen.getByRole('button', { name: 'lokin home' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Notifications/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Profile and settings' })).toBeTruthy();
  });
});
