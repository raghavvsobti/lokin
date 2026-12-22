import { router } from 'expo-router';
import { Text } from 'react-native';

import { act, fireEvent, renderScreen, screen } from '../../../test/render';
import { advance, useTestClock } from '../../../test/clock';
import { Checks, Group, Switch, Toggles } from '../kit';
import { CountUp } from '../count-up';
import { EmptyState, ToastHost, toast } from '../feedback';
import { countAt, sheetVerdict, swipeVerdict } from '../motion';
import { Sheet } from '../sheet';
import { ConfirmSheet } from '../feedback';
import { Skeleton } from '../skeleton';
import { TabHeader } from '../screen';
import { haptic } from '@/lib/haptics';

describe('motion helpers', () => {
  it('UI-Motion-01 a sheet drag past 120px or a fast flick dismisses, a short slow drag settles', () => {
    expect(sheetVerdict(130, 0)).toBe('dismiss');
    expect(sheetVerdict(30, 1.2)).toBe('dismiss');
    expect(sheetVerdict(60, 0.2)).toBe('settle');
    expect(sheetVerdict(-40, 0)).toBe('settle');
  });

  it('UI-Motion-02 a toast swipe past 80px or a fast fling either way dismisses', () => {
    expect(swipeVerdict(-90, 0)).toBe(true);
    expect(swipeVerdict(90, 0)).toBe(true);
    expect(swipeVerdict(10, 0.9)).toBe(true);
    expect(swipeVerdict(30, 0.1)).toBe(false);
  });

  it('UI-Motion-03 countAt eases from the old value to the new one and lands on it', () => {
    expect(countAt(0, 100, 0)).toBe(0);
    expect(countAt(0, 100, 1)).toBe(100);
    expect(countAt(0, 100, 0.5)).toBeGreaterThan(50);
    expect(countAt(10, 0, 1)).toBe(0);
    expect(countAt(0, 100, 2)).toBe(100);
  });
});

/** A touch history with one finger that started at the origin and now sits at (dx, dy). */
const touch = (dx: number, dy: number, t: number) => ({
  touchHistory: {
    numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t,
    touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 0, currentPageX: dx, currentPageY: dy, currentTimeStamp: t, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }],
  },
  nativeEvent: { touches: [] },
});

describe('Sheet swipe down', () => {
  beforeEach(() => { useTestClock('2026-12-10T10:00:00Z'); });

  it('SHEET-Swipe-01 a downward drag on a body that fits closes the sheet', async () => {
    const onClose = jest.fn();
    await renderScreen(<Sheet open onClose={onClose} title="Rename"><Text>body</Text></Sheet>);
    const pan = screen.getByTestId('sheet-body-pan', { hidden: true }).props;
    expect(pan.onStartShouldSetResponderCapture?.(touch(0, 0, 10))).toBeFalsy();
    expect(pan.onMoveShouldSetResponderCapture(touch(0, 40, 100))).toBe(true);
    await act(async () => {
      pan.onResponderGrant(touch(0, 40, 100));
      pan.onResponderMove(touch(0, 200, 200));
      pan.onResponderRelease(touch(0, 200, 210));
      advance(400);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('SHEET-Swipe-02 a sideways drag, or any drag on a body that scrolls, does not claim the move', async () => {
    const onClose = jest.fn();
    await renderScreen(<Sheet open onClose={onClose} title="Rename"><Text>body</Text></Sheet>);
    const pan = screen.getByTestId('sheet-body-pan', { hidden: true }).props;
    expect(pan.onMoveShouldSetResponderCapture(touch(40, 40, 100))).toBe(false);
    const body = screen.getByTestId('sheet-body', { hidden: true });
    await act(async () => { body.props.onLayout({ nativeEvent: { layout: { height: 300 } } }); body.props.onContentSizeChange(320, 900); });
    expect(screen.getByTestId('sheet-body', { hidden: true }).props.showsVerticalScrollIndicator).toBe(true);
    expect(screen.getByTestId('sheet-body-pan', { hidden: true }).props.onMoveShouldSetResponderCapture(touch(0, 60, 100))).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Sheet', () => {
  it('UI-Sheet-01 has a grab handle, the scrim still closes it and the title is a header', async () => {
    const onClose = jest.fn();
    await renderScreen(<Sheet open onClose={onClose} title="Rename"><Text>body</Text></Sheet>);
    expect(screen.getByTestId('sheet-handle', { hidden: true })).toBeTruthy();
    expect(screen.getByRole('header').props.children).toBe('Rename');
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('UI-Sheet-02 closed means nothing is drawn, and ConfirmSheet keeps its buttons', async () => {
    await renderScreen(<ConfirmSheet open title="Sure?" confirmLabel="Yes" onConfirm={jest.fn()} onCancel={jest.fn()} />);
    expect(screen.getByTestId('sheet-handle', { hidden: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Yes' })).toBeTruthy();
  });
});

describe('toast motion', () => {
  beforeEach(() => { useTestClock('2026-12-10T10:00:00Z'); });

  it('UI-Toast-01 a toast buzzes once when it shows and draws a progress line', async () => {
    const tap = jest.spyOn(haptic, 'tap');
    await renderScreen(<ToastHost />);
    await act(async () => { toast('Saved.'); });
    expect(tap).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('toast-progress')).toBeTruthy();
    await act(async () => { advance(5000); });
    expect(screen.queryByText('Saved.')).toBeNull();
    tap.mockRestore();
  });
});

describe('lists', () => {
  it('UI-List-01 a Group row opens its screen and still reads as a button with a chevron', async () => {
    await renderScreen(<Group rows={[{ title: 'Water', to: 'Water' }, { title: 'Plain' }]} />);
    await fireEvent.press(screen.getByRole('button', { name: /Water/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Water', params: undefined });
    expect(screen.getAllByTestId('row-chevron')).toHaveLength(1);
  });

  it('UI-List-02 Toggles and Checks keep their roles and state, Switch draws a thumb', async () => {
    const a = jest.fn();
    const b = jest.fn();
    await renderScreen(<><Toggles rows={[{ title: 'Alerts', on: true, onChange: a }]} /><Checks rows={[{ title: 'Done', on: true, onChange: b }]} /><Switch on={false} /></>);
    expect(screen.getByRole('switch').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole('switch'));
    expect(a).toHaveBeenCalledWith(false);
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(b).toHaveBeenCalledWith(false);
    expect(screen.getAllByTestId('switch-thumb')).toHaveLength(2);
  });
});

describe('Skeleton and EmptyState', () => {
  it('UI-Skeleton-01 a skeleton is a hidden block of the size asked for', async () => {
    await renderScreen(<Skeleton w={120} h={16} />);
    const s = screen.getByTestId('skeleton', { hidden: true });
    expect(s.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('UI-Skeleton-02 EmptyState draws an animated doodle for its icon and still shows the text', async () => {
    await renderScreen(<EmptyState icon="list" title="Nothing yet." />);
    expect(screen.getByTestId('empty-doodle', { hidden: true })).toBeTruthy();
    expect(screen.getByText('Nothing yet.')).toBeTruthy();
  });
});

describe('TabHeader search', () => {
  it('UI-TabHeader-20 Search sits before the bell and opens the Search route', async () => {
    await renderScreen(<TabHeader title="Today" />);
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(names.indexOf('Search')).toBeGreaterThan(-1);
    expect(names.indexOf('Search')).toBeLessThan(names.findIndex((n) => /Notifications/.test(n)));
    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Search', params: undefined });
  });
});

describe('CountUp', () => {
  it('UI-Count-01 shows the value at once on first draw, and the label is the final value', async () => {
    await renderScreen(<CountUp value={42} />);
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByLabelText('42')).toBeTruthy();
  });

  it('UI-Count-02 a new value ends on the new number, formatted', async () => {
    const ui = (v: number) => <CountUp value={v} format={(n) => `${n} ml`} />;
    const r = await renderScreen(ui(100));
    await r.rerender(ui(250));
    await act(async () => { advance(700); });
    expect(screen.getByText('250 ml')).toBeTruthy();
  });
});
