import '@/features';
import { router } from 'expo-router';
import { Dimensions } from 'react-native';

import Tour from '@/app/Tour';
import { TOUR } from '@/features/shell/tour';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { act, fireEvent, renderScreen, screen } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  jest.clearAllMocks();
});

const left = () => (router.back as jest.Mock).mock.calls.length + (router.replace as jest.Mock).mock.calls.length;

describe('Tour', () => {
  it('START-Tour-10 opens on step 1 of 7 with Next and Skip, and no Back', async () => {
    await renderScreen(<Tour />);
    expect(screen.getByLabelText(`Step 1 of ${TOUR.length}`)).toBeTruthy();
    expect(screen.getByRole('header', { name: TOUR[0].title })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('START-Tour-11 Next walks to the last step, where the button says Let’s go and leaves', async () => {
    await renderScreen(<Tour />);
    for (let n = 1; n < TOUR.length; n++) await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Next' })); });
    expect(screen.getByLabelText(`Step ${TOUR.length} of ${TOUR.length}`)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(left()).toBe(0);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Let’s go' })); });
    expect(left()).toBe(1);
  });

  it('START-Tour-12 Skip leaves from any step', async () => {
    await renderScreen(<Tour />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the tour' })); });
    expect(left()).toBe(1);
  });

  it('START-Tour-13 a swipe that lands on page 3 moves the progress to step 3', async () => {
    await renderScreen(<Tour />);
    const { width } = Dimensions.get('window');
    await act(async () => { fireEvent(screen.getByTestId('tour-pager'), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: width * 2, y: 0 } } }); });
    expect(screen.getByLabelText(`Step 3 of ${TOUR.length}`)).toBeTruthy();
  });
});

describe('Tour, everything and once', () => {
  it('START-Tour-20 opening the tour marks it seen; a feature row opens its screen', async () => {
    useSettings.setState({ tourSeen: false });
    await renderScreen(<Tour />);
    expect(useSettings.getState().tourSeen).toBe(true);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: /^The bell\./ })); });
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Inbox' }));
  });
});

describe('Tour opens once on its own', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  it('START-Tour-21 Today opens the tour for a person who has not seen it, and never again after', async () => {
    const Main = require('@/app/index').default as () => React.JSX.Element;
    useSettings.setState({ tourSeen: false });
    await renderScreen(<Main />);
    await act(async () => { jest.advanceTimersByTime(700); });
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Tour' }));
    (router.push as jest.Mock).mockClear();
    useSettings.setState({ tourSeen: true });
    await renderScreen(<Main />);
    await act(async () => { jest.advanceTimersByTime(700); });
    expect(router.push).not.toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Tour' }));
  });
});
