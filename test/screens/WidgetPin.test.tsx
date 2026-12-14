jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

jest.mock('@/features/quick/pin', () => ({ canPin: jest.fn(() => true), pinWidget: jest.fn(() => true), widgetCount: jest.fn(() => 0) }));

import { fireEvent } from '@testing-library/react-native';

import Widget from '@/app/Widget';
import { ToastHost } from '@/ui';
import { registry } from '@/lib/registry';
import { renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

const mockPin = jest.requireMock('@/features/quick/pin') as { canPin: jest.Mock; pinWidget: jest.Mock; widgetCount: jest.Mock };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useTestClock('2026-12-10T10:00');
  mockPin.canPin.mockReturnValue(true); mockPin.pinWidget.mockReset().mockReturnValue(true); mockPin.widgetCount.mockReturnValue(0);
});

describe('Widget pin', () => {
  it('WIDGET-20 "Add to home screen" asks the launcher to place that widget', async () => {
    await renderScreen(<><Widget /><ToastHost /></>);
    await fireEvent.press(screen.getAllByText('Add to home screen')[0]!);
    expect(mockPin.pinWidget).toHaveBeenCalledWith('LokinShortcuts');
    expect(await screen.findByText('Confirm on the card to place it.')).toBeTruthy();
  });

  it('WIDGET-21 a launcher that cannot pin gets the manual steps line', async () => {
    mockPin.pinWidget.mockReturnValue(false);
    await renderScreen(<><Widget /><ToastHost /></>);
    await fireEvent.press(screen.getAllByText('Add to home screen')[1]!);
    expect(mockPin.pinWidget).toHaveBeenCalledWith('LokinQuickLog');
    expect(await screen.findByText('Your launcher cannot add it from here. Use the steps below.')).toBeTruthy();
  });

  it('WIDGET-22 a widget already on the home screen says so', async () => {
    mockPin.widgetCount.mockReturnValue(1);
    await renderScreen(<><Widget /><ToastHost /></>);
    expect(screen.getAllByText('One is on your home screen.').length).toBe(2);
    expect(screen.getAllByText('Add another').length).toBe(2);
  });

  it('WIDGET-23 no pin support: no button', async () => {
    mockPin.canPin.mockReturnValue(false);
    await renderScreen(<><Widget /><ToastHost /></>);
    expect(screen.queryByText('Add to home screen')).toBeNull();
  });
});
