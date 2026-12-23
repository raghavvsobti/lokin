import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/kids/store';
import '@/features/kids/selectors';
import Pings from '@/app/Pings';
import Settings from '@/app/Settings';
import { NameBox } from '@/features/shell/NameBox';
import { registry } from '@/lib/registry';
import { StyleSheet } from 'react-native';
import { renderScreen, screen } from '../render';

beforeEach(() => registry.resetAll());

describe('Every page, round A', () => {
  it('SHELL-Pings-20 ping switches sit under three headings', async () => {
    await renderScreen(<Pings />);
    for (const h of ['Your day', 'People', 'Housekeeping']) expect(screen.getByText(h)).toBeTruthy();
    expect(screen.getByLabelText(/^Water, /)).toBeTruthy();
    expect(screen.getByLabelText(/^Flash cards, /)).toBeTruthy();
  });

  it('SHELL-Settings-20 theme and appearance come before data and exit rows', async () => {
    await renderScreen(<Settings />);
    const names = ['Nudges', 'Make it yours', 'Your stuff', 'About Betterish', 'Exit doors'];
    const json = JSON.stringify(screen.toJSON());
    const at = names.map((n) => json.indexOf(`"${n}"`));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('SHELL-NameBox-01 a long title can wrap: the input is not capped at one line', async () => {
    await renderScreen(<NameBox label="Task" value="Take out the laundry and fold it" onChangeText={() => undefined} bg="#ff5c39" />);
    const input = screen.getByLabelText('Task');
    expect(input.props.multiline).toBe(true);
    expect(input.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(input.props.style).height).toBeUndefined();
  });
});
