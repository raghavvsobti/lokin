import Inbox from '@/app/Inbox';
import { renderScreen, screen } from '../render';

describe('Inbox', () => {
  it('shows the title', async () => {
    await renderScreen(<Inbox />);
    expect(screen.getAllByText('Notifications').length).toBeGreaterThan(0);
  });
});
